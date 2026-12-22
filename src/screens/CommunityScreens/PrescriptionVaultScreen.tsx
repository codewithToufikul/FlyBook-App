import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    Image,
    ActivityIndicator,
    Alert,
    Modal,
    TextInput,
    KeyboardAvoidingView,
    Platform,
    Dimensions
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import DateTimePicker from '@react-native-community/datetimepicker';
import notifee, { AndroidImportance, RepeatFrequency, TriggerType } from '@notifee/react-native';
import { get, post, patch, del } from '../../services/api';
import { useTheme } from '../../contexts/ThemeContext';
import { pick, types } from '@react-native-documents/picker';
import { uploadToS3 } from '../../utils/s3Upload';
import { openPdfLink } from '../../utils/openLink';

const { width, height } = Dimensions.get('window');

const DEFAULT_SLOT_PRESETS = [
    { label: 'সকাল', time: '08:00' },
    { label: 'দুপুর', time: '14:00' },
    { label: 'বিকাল', time: '17:00' },
    { label: 'সন্ধ্যা', time: '19:30' },
    { label: 'রাত', time: '22:00' },
];

interface AlarmSlot {
    label: string;
    time: string;
}

interface VaultAlarm {
    _id: string;
    title: string;
    medicineName?: string;
    message?: string;
    slots: AlarmSlot[];
    isActive: boolean;
}

interface Prescription {
    _id: string;
    userId: string;
    title: string;
    description: string;
    doctorHospitalName: string;
    fileUrl: string;
    fileType: string;
    date: string;
    createdAt: string;
}

const PrescriptionVaultScreen = () => {
    const navigation = useNavigation();
    const route = useRoute();
    const { isDark } = useTheme();

    // Route params: mode ('patient' | 'doctor'), patientId (if doctor mode), patientName (if doctor mode)
    const { mode = 'patient', patientId, patientName } = route.params as {
        mode?: 'patient' | 'doctor';
        patientId?: string;
        patientName?: string;
    };

    const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
    const [incomingReports, setIncomingReports] = useState<any[]>([]);
    const [respondingId, setRespondingId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    // Vault Tab & Alarm state
    const [vaultTab, setVaultTab] = useState<'records' | 'alarms'>('records');
    const [alarms, setAlarms] = useState<VaultAlarm[]>([]);
    const [alarmsLoading, setAlarmsLoading] = useState(false);
    const [alarmModalVisible, setAlarmModalVisible] = useState(false);
    const [alarmTitle, setAlarmTitle] = useState('');
    const [alarmMessage, setAlarmMessage] = useState('');
    const [alarmSlots, setAlarmSlots] = useState<AlarmSlot[]>([
        { label: 'সকাল', time: '08:00' },
    ]);
    const [savingAlarm, setSavingAlarm] = useState(false);
    const [activeSlotPickerIdx, setActiveSlotPickerIdx] = useState<number | null>(null);

    // Upload state
    const [modalVisible, setModalVisible] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [doctorHospitalName, setDoctorHospitalName] = useState('');
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [selectedFile, setSelectedFile] = useState<{ uri: string; name: string; type: string; size: number } | null>(null);

    // Zoom modal state
    const [zoomModalVisible, setZoomModalVisible] = useState(false);
    const [zoomImageUrl, setZoomImageUrl] = useState('');
    const [zoomImageTitle, setZoomImageTitle] = useState('');
    const [imageScale, setImageScale] = useState(1);
    const [imageLoading, setImageLoading] = useState(false);
    const [imageError, setImageError] = useState(false);

    useEffect(() => {
        fetchPrescriptions();
        if (mode === 'patient') {
            fetchAlarms();
        }
    }, []);

    const scheduleLocalAlarmNotifications = async (alarm: VaultAlarm) => {
        try {
            const channelId = await notifee.createChannel({
                id: 'vault_alarms',
                name: 'Vault Medicine & Custom Alarms',
                importance: AndroidImportance.HIGH,
                sound: 'default',
            });

            for (let i = 0; i < (alarm.slots || []).length; i++) {
                const slot = alarm.slots[i];
                const [hhStr, mmStr] = (slot.time || '08:00').split(':');
                const hh = parseInt(hhStr, 10) || 8;
                const mm = parseInt(mmStr, 10) || 0;

                const nextTrigger = new Date();
                nextTrigger.setHours(hh, mm, 0, 0);
                if (nextTrigger.getTime() <= Date.now()) {
                    nextTrigger.setDate(nextTrigger.getDate() + 1);
                }

                await notifee.createTriggerNotification(
                    {
                        id: `vault_${alarm._id}_${i}`,
                        title: `⏰ ${alarm.title} (${slot.label})`,
                        body: alarm.message || `এখন ${alarm.title} গ্রহণ করার সময় হয়েছে।`,
                        android: {
                            channelId,
                            importance: AndroidImportance.HIGH,
                            pressAction: { id: 'default' },
                        },
                    },
                    {
                        type: TriggerType.TIMESTAMP,
                        timestamp: nextTrigger.getTime(),
                        repeatFrequency: RepeatFrequency.DAILY,
                    }
                );
            }
        } catch (err) {
            console.warn('Local alarm scheduling skipped:', err);
        }
    };

    const cancelLocalAlarmNotifications = async (alarm: VaultAlarm) => {
        try {
            for (let i = 0; i < (alarm.slots || []).length; i++) {
                await notifee.cancelNotification(`vault_${alarm._id}_${i}`);
            }
        } catch (_) { }
    };

    const fetchAlarms = async () => {
        setAlarmsLoading(true);
        try {
            const res = await get<{ success: boolean; data: VaultAlarm[] }>('/api/vault-alarms');
            if (res.success) {
                setAlarms(res.data || []);
            }
        } catch (err) {
            console.error('Error fetching alarms:', err);
        } finally {
            setAlarmsLoading(false);
        }
    };

    const handleAddAlarmSlot = () => {
        const nextPreset = DEFAULT_SLOT_PRESETS[alarmSlots.length] || {
            label: `সময় ${alarmSlots.length + 1}`,
            time: '20:00',
        };
        setAlarmSlots(prev => [...prev, { ...nextPreset }]);
    };

    const handleSaveAlarm = async () => {
        if (!alarmTitle.trim()) {
            Alert.alert('Required', 'ওষুধের নাম বা এলার্মের শিরোনাম লিখুন।');
            return;
        }
        setSavingAlarm(true);
        try {
            const res = await post<{ success: boolean; data: VaultAlarm }>('/api/vault-alarms', {
                title: alarmTitle.trim(),
                medicineName: alarmTitle.trim(),
                message: alarmMessage.trim(),
                slots: alarmSlots,
            });
            if (res.success && res.data) {
                await scheduleLocalAlarmNotifications(res.data);
                setAlarms(prev => [res.data, ...prev]);
                setAlarmModalVisible(false);
                setAlarmTitle('');
                setAlarmMessage('');
                setAlarmSlots([{ label: 'সকাল', time: '08:00' }]);
                Alert.alert('Alarm Set!', 'সময় অনুযায়ী অটোমেটিক এলার্ম মেসেজ যাবে।');
            }
        } catch (err: any) {
            Alert.alert('Error', err.message || 'Failed to create alarm');
        } finally {
            setSavingAlarm(false);
        }
    };

    const handleToggleAlarm = async (alarm: VaultAlarm) => {
        try {
            const res = await patch<{ success: boolean; isActive: boolean }>(
                `/api/vault-alarms/${alarm._id}/toggle`,
                {}
            );
            if (res.success) {
                setAlarms(prev => prev.map(a => (a._id === alarm._id ? { ...a, isActive: res.isActive } : a)));
                if (res.isActive) {
                    await scheduleLocalAlarmNotifications(alarm);
                } else {
                    await cancelLocalAlarmNotifications(alarm);
                }
            }
        } catch (err: any) {
            Alert.alert('Error', err.message || 'Failed to toggle alarm');
        }
    };

    const handleDeleteAlarm = async (alarm: VaultAlarm) => {
        try {
            const res = await del<{ success: boolean }>(`/api/vault-alarms/${alarm._id}`);
            if (res.success) {
                await cancelLocalAlarmNotifications(alarm);
                setAlarms(prev => prev.filter(a => a._id !== alarm._id));
            }
        } catch (err: any) {
            Alert.alert('Error', err.message || 'Failed to delete alarm');
        }
    };

    const fetchPrescriptions = async () => {
        setLoading(true);
        try {
            const url = mode === 'doctor' && patientId
                ? `/api/prescriptions/patient/${patientId}`
                : '/api/prescriptions';

            const [res, incomingRes] = await Promise.all([
                get<{ success: boolean; data: Prescription[] }>(url),
                mode === 'patient'
                    ? get<{ success: boolean; data: any[] }>('/api/prescriptions/incoming').catch(() => ({ success: false, data: [] }))
                    : Promise.resolve({ success: true, data: [] }),
            ]);
            if (res.success) {
                setPrescriptions(res.data);
            }
            if (incomingRes?.success) {
                setIncomingReports(incomingRes.data || []);
            }
        } catch (error: any) {
            console.error('Error fetching prescriptions:', error);
            Alert.alert('Error', error.message || 'Failed to fetch prescriptions');
        } finally {
            setLoading(false);
        }
    };

    const handleRespondIncoming = async (transferId: string, action: 'approve' | 'reject') => {
        setRespondingId(transferId);
        try {
            const res = await post<{ success: boolean; message?: string }>(
                `/api/prescriptions/incoming/${transferId}/respond`,
                { action }
            );
            if (res.success) {
                Alert.alert(
                    action === 'approve' ? 'Saved to Vault' : 'Declined',
                    res.message || (action === 'approve' ? 'Report saved permanently to your vault.' : 'Report declined.')
                );
                fetchPrescriptions();
            }
        } catch (err: any) {
            Alert.alert('Error', err.message || 'Failed to process request');
        } finally {
            setRespondingId(null);
        }
    };

    const handlePickDocument = async () => {
        try {
            const result = await pick({
                type: [types.pdf, types.images],
                allowMultiSelection: false,
            });

            if (result && result.length > 0) {
                const file = result[0];

                // Max size validation: 10MB
                const maxSizeBytes = 10 * 1024 * 1024;
                if (file.size && file.size > maxSizeBytes) {
                    Alert.alert('File Too Large', 'Maximum file size allowed is 10MB.');
                    return;
                }

                setSelectedFile({
                    uri: file.uri,
                    name: file.name || (file.type?.includes('pdf') ? 'document.pdf' : 'prescription.jpg'),
                    type: file.type || (file.uri.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg'),
                    size: file.size || 0,
                });

                // Auto-fill title with filename if empty
                if (!title) {
                    const cleanName = file.name ? file.name.replace(/\.[^/.]+$/, "") : 'Prescription';
                    setTitle(cleanName);
                }
            }
        } catch (error: any) {
            if (error?.code !== 'DOCUMENT_PICKER_CANCELED') {
                console.error('Document picking failed:', error);
                Alert.alert('Error', 'Failed to pick prescription document');
            }
        }
    };

    const handleUploadPrescription = async () => {
        if (!selectedFile) {
            Alert.alert('Missing File', 'Please select a PDF or Image file to upload.');
            return;
        }

        if (!title.trim()) {
            Alert.alert('Missing Title', 'Please enter a title for the prescription.');
            return;
        }

        setUploading(true);
        setUploadProgress(0);

        try {
            // 1. Upload to S3
            const s3Folder = selectedFile.type.includes('pdf') ? 'prescriptions/pdf' : 'prescriptions/image';
            const uploadResult = await uploadToS3(
                selectedFile.uri,
                selectedFile.type,
                s3Folder,
                (progress: number) => setUploadProgress(progress)
            );

            if (!uploadResult?.url) {
                throw new Error('Upload returned no URL');
            }

            // 2. Save metadata to backend database
            const payload = {
                title: title.trim(),
                description: description.trim(),
                doctorHospitalName: doctorHospitalName.trim(),
                fileUrl: uploadResult.url,
                fileType: selectedFile.type,
                date: date.trim() || new Date().toISOString().split('T')[0],
            };

            const dbRes = await post<{ success: boolean; data: Prescription }>('/api/prescriptions', payload);

            if (dbRes.success) {
                Alert.alert('Success', 'Prescription stored successfully in vault');
                setModalVisible(false);
                // Reset form
                setTitle('');
                setDescription('');
                setDoctorHospitalName('');
                setDate(new Date().toISOString().split('T')[0]);
                setSelectedFile(null);
                // Refresh list
                fetchPrescriptions();
            }
        } catch (error: any) {
            console.error('Prescription upload failed:', error);
            Alert.alert('Upload Error', error.message || 'Failed to upload prescription to vault');
        } finally {
            setUploading(false);
            setUploadProgress(0);
        }
    };

    const handleDeletePrescription = (id: string) => {
        Alert.alert(
            'Delete Prescription',
            'Are you sure you want to permanently delete this medical record?',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            const res = await del<{ success: boolean }>(`/api/prescriptions/${id}`);
                            if (res.success) {
                                setPrescriptions(prev => prev.filter(p => p._id !== id));
                            }
                        } catch (err: any) {
                            Alert.alert('Error', err.message || 'Failed to delete prescription');
                        }
                    }
                }
            ]
        );
    };

    const handleViewFile = (prescription: Prescription) => {
        const rawUrl = (prescription.fileUrl || '').trim();
        if (!rawUrl) {
            Alert.alert('Error', 'File URL is missing');
            return;
        }
        const isPdf =
            (prescription.fileType || '').toLowerCase().includes('pdf') ||
            rawUrl.toLowerCase().split('?')[0].endsWith('.pdf');
        if (isPdf) {
            openPdfLink(rawUrl, isDark).catch((err) => {
                console.error('Error opening PDF:', err);
                Alert.alert('Error', 'Cannot open PDF link');
            });
        } else {
            const resolvedUrl =
                rawUrl.startsWith('http://') || rawUrl.startsWith('https://') || rawUrl.startsWith('file://') || rawUrl.startsWith('data:')
                    ? rawUrl
                    : `https://${rawUrl.replace(/^\/+/, '')}`;
            // Open zoom modal for image
            setImageScale(1);
            setImageError(false);
            setImageLoading(true);
            setZoomImageUrl(encodeURI(resolvedUrl));
            setZoomImageTitle(prescription.title || 'Prescription');
            setZoomModalVisible(true);
        }
    };

    // Zoom handlers
    const zoomIn = () => setImageScale(prev => Math.min(prev + 0.3, 4));
    const zoomOut = () => setImageScale(prev => Math.max(prev - 0.3, 0.7));
    const resetZoom = () => setImageScale(1);

    const openInBrowser = () => {
        if (zoomImageUrl) {
            openPdfLink(zoomImageUrl, isDark).catch(() => Alert.alert('Error', 'Cannot open image link'));
        }
    };

    return (
        <View style={[styles.container, isDark && { backgroundColor: '#0F172A' }]}>
            {/* Header */}
            <View style={[styles.header, isDark && { backgroundColor: '#0F172A', borderBottomColor: '#1E293B' }]}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <Ionicons name="arrow-back" size={24} color={isDark ? '#FFF' : '#1E293B'} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, isDark && { color: '#FFF' }]}>
                    {mode === 'doctor' ? `${patientName || 'Patient'}'s Vault` : 'Prescription Vault'}
                </Text>
                {mode === 'patient' ? (
                        <TouchableOpacity
                            style={styles.addHeaderBtn}
                            onPress={() => (vaultTab === 'alarms' ? setAlarmModalVisible(true) : setModalVisible(true))}
                        >
                            <Ionicons name="add" size={24} color={isDark ? '#FFF' : '#4F46E5'} />
                        </TouchableOpacity>
                        ) : (
                        <View style={{ width: 40 }} />
                )}
                    </View>

            {/* Patient Sub-Tabs: Prescriptions vs Alarms */}
                {mode === 'patient' && (
                    <View style={{
                        flexDirection: 'row',
                        paddingHorizontal: 16,
                        paddingVertical: 10,
                        gap: 10,
                        backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                        borderBottomWidth: 1,
                        borderBottomColor: isDark ? '#1E293B' : '#F1F5F9',
                    }}>
                        <TouchableOpacity
                            onPress={() => setVaultTab('records')}
                            style={{
                                flex: 1,
                                paddingVertical: 10,
                                borderRadius: 12,
                                alignItems: 'center',
                                backgroundColor: vaultTab === 'records' ? '#4F46E5' : (isDark ? '#1E293B' : '#F1F5F9'),
                            }}
                        >
                            <Text style={{ fontWeight: '700', fontSize: 13, color: vaultTab === 'records' ? '#FFF' : '#64748B' }}>
                                📄 Prescriptions ({prescriptions.length})
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            onPress={() => setVaultTab('alarms')}
                            style={{
                                flex: 1,
                                paddingVertical: 10,
                                borderRadius: 12,
                                alignItems: 'center',
                                backgroundColor: vaultTab === 'alarms' ? '#0D9488' : (isDark ? '#1E293B' : '#F1F5F9'),
                            }}
                        >
                            <Text style={{ fontWeight: '700', fontSize: 13, color: vaultTab === 'alarms' ? '#FFF' : '#64748B' }}>
                                ⏰ এলার্ম / Alarms ({alarms.length})
                            </Text>
                        </TouchableOpacity>
                    </View>
                )}

                {/* List */}
                    { vaultTab === 'alarms' && mode === 'patient' ? (
                        <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
                            <TouchableOpacity
                                onPress={() => setAlarmModalVisible(true)}
                                style={{
                                    backgroundColor: '#0D9488',
                                    borderRadius: 14,
                                    paddingVertical: 13,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexDirection: 'row',
                                    gap: 8,
                                    marginBottom: 16,
                                }}
                            >
                                <Ionicons name="alarm-outline" size={20} color="#FFF" />
                                <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 14 }}>
                                    + নতুন এলার্ম / ওষুধের সময় সেট করুন
                                </Text>
                            </TouchableOpacity>

                            {alarmsLoading ? (
                                <ActivityIndicator size="large" color="#0D9488" style={{ marginTop: 30 }} />
                            ) : alarms.length === 0 ? (
                                <View style={styles.emptyContainer}>
                                    <Ionicons name="alarm-outline" size={64} color={isDark ? '#334155' : '#CBD5E1'} />
                                    <Text style={[styles.emptyTitle, isDark && { color: '#FFF' }]}>কোনো এলার্ম সেট করা নেই</Text>
                                    <Text style={styles.emptySubtitle}>
                                        কখন কোন ওষুধ খাবেন বা যেকোনো রিমাইন্ডার সকাল, দুপুর, বিকাল সময় অনুযায়ী সেট করুন — অটোমেটিক মেসেজ যাবে!
                                    </Text>
                                </View>
                            ) : (
                                alarms.map((alarm) => (
                                    <View
                                        key={alarm._id}
                                        style={[
                                            styles.vaultCard,
                                            { flexDirection: 'column', alignItems: 'stretch' },
                                            isDark && { backgroundColor: '#1E293B', borderColor: '#334155' },
                                        ]}
                                    >
                                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <View style={{ flex: 1 }}>
                                                <Text style={[styles.cardTitle, isDark && { color: '#F8FAFC' }]}>
                                                    ⏰ {alarm.title}
                                                </Text>
                                                {alarm.message ? (
                                                    <Text style={[styles.descText, { marginTop: 2 }]} numberOfLines={2}>
                                                        {alarm.message}
                                                    </Text>
                                                ) : null}
                                            </View>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                                <TouchableOpacity
                                                    onPress={() => handleToggleAlarm(alarm)}
                                                    style={{
                                                        paddingHorizontal: 10,
                                                        paddingVertical: 5,
                                                        borderRadius: 999,
                                                        backgroundColor: alarm.isActive ? '#DCFCE7' : '#F1F5F9',
                                                    }}
                                                >
                                                    <Text style={{ fontSize: 11, fontWeight: '800', color: alarm.isActive ? '#15803D' : '#64748B' }}>
                                                        {alarm.isActive ? 'ON' : 'OFF'}
                                                    </Text>
                                                </TouchableOpacity>
                                                <TouchableOpacity onPress={() => handleDeleteAlarm(alarm)}>
                                                    <Ionicons name="trash-outline" size={18} color="#EF4444" />
                                                </TouchableOpacity>
                                            </View>
                                        </View>

                                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                                            {(alarm.slots || []).map((sl, idx) => (
                                                <View
                                                    key={idx}
                                                    style={{
                                                        backgroundColor: isDark ? '#0F172A' : '#F0FDFA',
                                                        borderWidth: 1,
                                                        borderColor: '#0D9488',
                                                        paddingHorizontal: 10,
                                                        paddingVertical: 5,
                                                        borderRadius: 10,
                                                    }}
                                                >
                                                    <Text style={{ fontSize: 12, fontWeight: '700', color: isDark ? '#2DD4BF' : '#0F766E' }}>
                                                        {sl.label} • {sl.time}
                                                    </Text>
                                                </View>
                                            ))}
                                        </View>
                                    </View>
                                ))
                            )}
                        </ScrollView>
                    ) : loading ? (
                        <View style={styles.centered}>
                            <ActivityIndicator size="large" color="#4F46E5" />
                            <Text style={[styles.loadingText, isDark && { color: '#94A3B8' }]}>Fetching vault records...</Text>
                        </View>
                    ) : prescriptions.length === 0 && incomingReports.length === 0 ? (
                        <View style={styles.emptyContainer}>
                            <Ionicons name="folder-open-outline" size={72} color={isDark ? '#334155' : '#CBD5E1'} />
                            <Text style={[styles.emptyTitle, isDark && { color: '#FFF' }]}>No prescriptions stored</Text>
                            <Text style={styles.emptySubtitle}>
                                {mode === 'doctor'
                                    ? 'This patient has not uploaded any medical records yet.'
                                    : 'Upload your prescriptions and medical history securely. PDFs, JPGs, and PNGs are supported.'}
                            </Text>
                            {mode === 'patient' && (
                                <TouchableOpacity style={styles.createBtn} onPress={() => setModalVisible(true)}>
                                    <Text style={styles.createBtnText}>Upload First Prescription</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    ) : (
                        <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
                            {/* Incoming Hospital Reports Pending User Approval */}
                            {mode === 'patient' && incomingReports.length > 0 && (
                                <View style={{ marginBottom: 18 }}>
                                    <Text style={{ fontSize: 13, fontWeight: '800', color: '#D97706', marginBottom: 8 }}>
                                        📩 Incoming Hospital Reports (Approval Required)
                                    </Text>
                                    {incomingReports.map((rep) => (
                                        <View
                                            key={rep._id}
                                            style={[
                                                styles.vaultCard,
                                                {
                                                    flexDirection: 'column',
                                                    alignItems: 'stretch',
                                                    backgroundColor: isDark ? '#1E293B' : '#FFFBEB',
                                                    borderColor: '#F59E0B',
                                                    borderWidth: 1.5,
                                                },
                                            ]}
                                        >
                                            <TouchableOpacity
                                                activeOpacity={0.8}
                                                onPress={() => handleViewFile(rep)}
                                                style={{ flexDirection: 'row', alignItems: 'center' }}
                                            >
                                                <View style={[styles.fileIconBox, { backgroundColor: '#FEF3C7', marginRight: 12 }]}>
                                                    <Ionicons
                                                        name={(rep.fileType || '').includes('pdf') ? 'document-text' : 'image'}
                                                        size={24}
                                                        color="#D97706"
                                                    />
                                                </View>
                                                <View style={{ flex: 1 }}>
                                                    <Text style={[styles.cardTitle, isDark && { color: '#F8FAFC' }]} numberOfLines={1}>
                                                        {rep.title}
                                                    </Text>
                                                    <Text style={styles.metaText}>
                                                        🏥 {rep.hospitalName} • {rep.date}
                                                    </Text>
                                                    {rep.description ? (
                                                        <Text style={styles.descText} numberOfLines={2}>{rep.description}</Text>
                                                    ) : null}
                                                </View>
                                                <Ionicons name="eye-outline" size={20} color="#D97706" />
                                            </TouchableOpacity>

                                            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                                                <TouchableOpacity
                                                    disabled={respondingId === rep._id}
                                                    onPress={() => handleRespondIncoming(rep._id, 'approve')}
                                                    style={{
                                                        flex: 1,
                                                        backgroundColor: '#10B981',
                                                        paddingVertical: 9,
                                                        borderRadius: 10,
                                                        alignItems: 'center',
                                                    }}
                                                >
                                                    <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 12 }}>
                                                        ✓ Approve &amp; Save to Vault
                                                    </Text>
                                                </TouchableOpacity>
                                                <TouchableOpacity
                                                    disabled={respondingId === rep._id}
                                                    onPress={() => handleRespondIncoming(rep._id, 'reject')}
                                                    style={{
                                                        paddingHorizontal: 16,
                                                        backgroundColor: isDark ? '#334155' : '#FEE2E2',
                                                        paddingVertical: 9,
                                                        borderRadius: 10,
                                                        alignItems: 'center',
                                                    }}
                                                >
                                                    <Text style={{ color: '#EF4444', fontWeight: '800', fontSize: 12 }}>
                                                        Reject
                                                    </Text>
                                                </TouchableOpacity>
                                            </View>
                                        </View>
                                    ))}
                                </View>
                            )}

                            {prescriptions.map(item => {
                                const isPdf =
                                    (item.fileType || '').toLowerCase().includes('pdf') ||
                                    (item.fileUrl || '').toLowerCase().split('?')[0].endsWith('.pdf');
                                return (
                                    <TouchableOpacity
                                        key={item._id}
                                        activeOpacity={0.8}
                                        onPress={() => handleViewFile(item)}
                                        style={[styles.vaultCard, isDark && { backgroundColor: '#1E293B', borderColor: '#334155' }]}
                                    >
                                        <View style={styles.cardLeft}>
                                            <View style={[styles.fileIconBox, { backgroundColor: isPdf ? '#FEE2E2' : '#E0F2FE' }]}>
                                                <Ionicons
                                                    name={isPdf ? 'document-text' : 'image'}
                                                    size={26}
                                                    color={isPdf ? '#EF4444' : '#0EA5E9'}
                                                />
                                            </View>
                                        </View>

                                        <View style={styles.cardCenter}>
                                            <Text style={[styles.cardTitle, isDark && { color: '#F1F5F9' }]} numberOfLines={1}>
                                                {item.title}
                                            </Text>

                                            {item.doctorHospitalName ? (
                                                <View style={styles.metaRow}>
                                                    <Ionicons name="medkit-outline" size={13} color="#64748B" />
                                                    <Text style={styles.metaText} numberOfLines={1}>
                                                        {item.doctorHospitalName}
                                                    </Text>
                                                </View>
                                            ) : null}

                                            <View style={styles.metaRow}>
                                                <Ionicons name="calendar-outline" size={13} color="#64748B" />
                                                <Text style={styles.metaText}>{item.date}</Text>
                                            </View>

                                            {item.description ? (
                                                <Text style={styles.descText} numberOfLines={2}>
                                                    {item.description}
                                                </Text>
                                            ) : null}
                                        </View>

                                        <View style={styles.cardRight}>
                                            {mode === 'patient' ? (
                                                <TouchableOpacity
                                                    style={styles.deleteBtn}
                                                    onPress={() => handleDeletePrescription(item._id)}
                                                >
                                                    <Ionicons name="trash-outline" size={18} color="#EF4444" />
                                                </TouchableOpacity>
                                            ) : (
                                                <Ionicons name="eye-outline" size={18} color={isDark ? '#64748B' : '#94A3B8'} />
                                            )}
                                        </View>
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                    )}

                {/* Add Alarm Modal */}
                <Modal visible={alarmModalVisible} animationType="slide" transparent onRequestClose={() => setAlarmModalVisible(false)}>
                    <View style={styles.modalOverlay}>
                        <View style={[styles.modalContent, isDark && { backgroundColor: '#0F172A' }]}>
                            <View style={styles.modalHeader}>
                                <Text style={[styles.modalTitle, isDark && { color: '#FFF' }]}>নতুন এলার্ম মেসেজ সেট করুন</Text>
                                <TouchableOpacity onPress={() => setAlarmModalVisible(false)}>
                                    <Ionicons name="close" size={24} color={isDark ? '#FFF' : '#333'} />
                                </TouchableOpacity>
                            </View>

                            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
                                <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
                                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#64748B', marginBottom: 6 }}>
                                        ওষুধের নাম বা এলার্মের শিরোনাম *
                                    </Text>
                                    <TextInput
                                        style={[styles.input, isDark && { backgroundColor: '#1E293B', borderColor: '#334155', color: '#FFF' }]}
                                        placeholder="যেমন: Napa Extra / প্রেসারের ওষুধ"
                                        placeholderTextColor="#94A3B8"
                                        value={alarmTitle}
                                        onChangeText={setAlarmTitle}
                                    />

                                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#64748B', marginBottom: 6 }}>
                                        এলার্ম মেসেজ (যা অটোমেটিক যাবে)
                                    </Text>
                                    <TextInput
                                        style={[styles.input, styles.textArea, isDark && { backgroundColor: '#1E293B', borderColor: '#334155', color: '#FFF' }]}
                                        placeholder="যেমন: খাওয়ার পর ১টি ট্যাবলেট খাবেন"
                                        placeholderTextColor="#94A3B8"
                                        multiline
                                        value={alarmMessage}
                                        onChangeText={setAlarmMessage}
                                    />

                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                                        <Text style={{ fontSize: 13, fontWeight: '800', color: isDark ? '#FFF' : '#1E293B' }}>
                                            সময়সূচি (সকাল / দুপুর / বিকাল)
                                        </Text>
                                        <TouchableOpacity
                                            onPress={handleAddAlarmSlot}
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                gap: 4,
                                                backgroundColor: '#0D9488',
                                                paddingHorizontal: 12,
                                                paddingVertical: 6,
                                                borderRadius: 10,
                                            }}
                                        >
                                            <Ionicons name="add" size={16} color="#FFF" />
                                            <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 12 }}>সময় যোগ করুন</Text>
                                        </TouchableOpacity>
                                    </View>

                                    {alarmSlots.map((slot, idx) => (
                                        <View
                                            key={idx}
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                gap: 8,
                                                marginBottom: 10,
                                            }}
                                        >
                                            <TextInput
                                                style={[
                                                    styles.input,
                                                    { flex: 1, marginBottom: 0 },
                                                    isDark && { backgroundColor: '#1E293B', borderColor: '#334155', color: '#FFF' },
                                                ]}
                                                value={slot.label}
                                                placeholder="যেমন: সকাল"
                                                placeholderTextColor="#94A3B8"
                                                onChangeText={(txt) =>
                                                    setAlarmSlots(prev => prev.map((s, i) => (i === idx ? { ...s, label: txt } : s)))
                                                }
                                            />
                                            <TouchableOpacity
                                                onPress={() => setActiveSlotPickerIdx(idx)}
                                                style={{
                                                    paddingHorizontal: 14,
                                                    height: 48,
                                                    borderRadius: 12,
                                                    borderWidth: 1,
                                                    borderColor: '#0D9488',
                                                    backgroundColor: isDark ? '#1E293B' : '#F0FDFA',
                                                    justifyContent: 'center',
                                                    alignItems: 'center',
                                                }}
                                            >
                                                <Text style={{ fontWeight: '800', color: '#0D9488', fontSize: 14 }}>
                                                    🕒 {slot.time}
                                                </Text>
                                            </TouchableOpacity>
                                            {alarmSlots.length > 1 && (
                                                <TouchableOpacity
                                                    onPress={() => setAlarmSlots(prev => prev.filter((_, i) => i !== idx))}
                                                    style={{ padding: 6 }}
                                                >
                                                    <Ionicons name="close-circle" size={22} color="#EF4444" />
                                                </TouchableOpacity>
                                            )}
                                        </View>
                                    ))}

                                    {activeSlotPickerIdx !== null && (
                                        <DateTimePicker
                                            mode="time"
                                            value={(() => {
                                                const [h, m] = (alarmSlots[activeSlotPickerIdx]?.time || '08:00').split(':');
                                                const d = new Date();
                                                d.setHours(parseInt(h, 10) || 8, parseInt(m, 10) || 0, 0, 0);
                                                return d;
                                            })()}
                                            is24Hour={false}
                                            onChange={(event, selectedDate) => {
                                                const targetIdx = activeSlotPickerIdx;
                                                if (Platform.OS === 'android') setActiveSlotPickerIdx(null);
                                                if (event.type === 'set' && selectedDate && targetIdx !== null) {
                                                    const hh = String(selectedDate.getHours()).padStart(2, '0');
                                                    const mm = String(selectedDate.getMinutes()).padStart(2, '0');
                                                    setAlarmSlots(prev =>
                                                        prev.map((s, i) => (i === targetIdx ? { ...s, time: `${hh}:${mm}` } : s))
                                                    );
                                                    if (Platform.OS === 'ios') setActiveSlotPickerIdx(null);
                                                }
                                            }}
                                        />
                                    )}
                                </ScrollView>

                                <TouchableOpacity
                                    style={[styles.submitBtn, { backgroundColor: '#0D9488' }, savingAlarm && { opacity: 0.6 }]}
                                    onPress={handleSaveAlarm}
                                    disabled={savingAlarm}
                                >
                                    <Text style={styles.submitBtnText}>
                                        {savingAlarm ? 'Saving...' : 'এলার্ম সেভ করুন'}
                                    </Text>
                                </TouchableOpacity>
                            </KeyboardAvoidingView>
                        </View>
                    </View>
                </Modal>

                {/* Upload Modal */}
                <Modal visible={modalVisible} animationType="slide" transparent>
                    <View style={styles.modalOverlay}>
                        <View style={[styles.modalContent, isDark && { backgroundColor: '#0F172A' }]}>
                            <View style={styles.modalHeader}>
                                <Text style={[styles.modalTitle, isDark && { color: '#FFF' }]}>Upload Medical Record</Text>
                                <TouchableOpacity onPress={() => setModalVisible(false)} disabled={uploading}>
                                    <Ionicons name="close" size={24} color={isDark ? '#FFF' : '#333'} />
                                </TouchableOpacity>
                            </View>

                            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
                                <ScrollView style={styles.form} showsVerticalScrollIndicator={false}>
                                    <TouchableOpacity style={styles.filePickerBtn} onPress={handlePickDocument} disabled={uploading}>
                                        <Ionicons name="cloud-upload-outline" size={28} color="#4F46E5" />
                                        <Text style={styles.filePickerText}>
                                            {selectedFile ? selectedFile.name : 'Select PDF or Image (Max 10MB)'}
                                        </Text>
                                        {selectedFile && (
                                            <Text style={styles.filePickerSize}>
                                                {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                                            </Text>
                                        )}
                                    </TouchableOpacity>

                                    <TextInput
                                        style={[styles.input, isDark && { backgroundColor: '#1E293B', color: '#FFF', borderColor: '#334155' }]}
                                        placeholder="Document Title (e.g. Tooth Extraction Memo)"
                                        placeholderTextColor="#94A3B8"
                                        value={title}
                                        onChangeText={setTitle}
                                        editable={!uploading}
                                    />

                                    <TextInput
                                        style={[styles.input, isDark && { backgroundColor: '#1E293B', color: '#FFF', borderColor: '#334155' }]}
                                        placeholder="Doctor or Hospital Name (Optional)"
                                        placeholderTextColor="#94A3B8"
                                        value={doctorHospitalName}
                                        onChangeText={setDoctorHospitalName}
                                        editable={!uploading}
                                    />

                                    <TextInput
                                        style={[styles.input, isDark && { backgroundColor: '#1E293B', color: '#FFF', borderColor: '#334155' }]}
                                        placeholder="Date (YYYY-MM-DD)"
                                        placeholderTextColor="#94A3B8"
                                        value={date}
                                        onChangeText={setDate}
                                        editable={!uploading}
                                    />

                                    <TextInput
                                        style={[styles.input, styles.textArea, isDark && { backgroundColor: '#1E293B', color: '#FFF', borderColor: '#334155' }]}
                                        placeholder="Notes / Description (Optional)"
                                        placeholderTextColor="#94A3B8"
                                        multiline
                                        numberOfLines={4}
                                        value={description}
                                        onChangeText={setDescription}
                                        editable={!uploading}
                                    />

                                    {uploading && (
                                        <View style={styles.progressContainer}>
                                            <ActivityIndicator size="small" color="#4F46E5" />
                                            <Text style={[styles.progressText, isDark && { color: '#CBD5E1' }]}>
                                                Uploading: {uploadProgress}%
                                            </Text>
                                            <View style={styles.progressBarBg}>
                                                <View style={[styles.progressBarFill, { width: `${uploadProgress}%` }]} />
                                            </View>
                                        </View>
                                    )}
                                </ScrollView>

                                <TouchableOpacity
                                    style={[styles.submitBtn, (!selectedFile || !title || uploading) && { opacity: 0.6 }]}
                                    onPress={handleUploadPrescription}
                                    disabled={!selectedFile || !title || uploading}
                                >
                                    <Text style={styles.submitBtnText}>Store in Vault</Text>
                                </TouchableOpacity>
                            </KeyboardAvoidingView>
                        </View>
                    </View>
                </Modal>

                {/* Image Zoom Modal */}
                <Modal
                    visible={zoomModalVisible}
                    transparent
                    animationType="fade"
                    onRequestClose={() => setZoomModalVisible(false)}
                >
                    <View style={styles.zoomContainer}>
                        <View style={styles.zoomHeader}>
                            <Text style={styles.zoomTitle} numberOfLines={1}>{zoomImageTitle}</Text>
                            <TouchableOpacity onPress={() => setZoomModalVisible(false)} style={styles.closeBtn}>
                                <Ionicons name="close" size={24} color="#FFF" />
                            </TouchableOpacity>
                        </View>

                        <View style={styles.zoomBody}>
                            {imageLoading && !imageError && (
                                <ActivityIndicator size="large" color="#38BDF8" style={{ position: 'absolute', zIndex: 2 }} />
                            )}
                            {imageError ? (
                                <View style={{ alignItems: 'center', padding: 24 }}>
                                    <Ionicons name="image-outline" size={56} color="#94A3B8" />
                                    <Text style={{ color: '#E2E8F0', fontSize: 15, fontWeight: '600', marginTop: 12, textAlign: 'center' }}>
                                        Unable to preview this image in-app
                                    </Text>
                                    <TouchableOpacity
                                        style={[styles.zoomBtn, { marginTop: 16, backgroundColor: '#0EA5E9' }]}
                                        onPress={openInBrowser}
                                    >
                                        <Text style={styles.zoomBtnText}>Open in Browser</Text>
                                    </TouchableOpacity>
                                </View>
                            ) : zoomImageUrl ? (
                                <Image
                                    source={{ uri: zoomImageUrl }}
                                    style={[styles.zoomImage, { transform: [{ scale: imageScale }] }]}
                                    resizeMode="contain"
                                    onLoadStart={() => setImageLoading(true)}
                                    onLoadEnd={() => setImageLoading(false)}
                                    onError={() => {
                                        setImageLoading(false);
                                        setImageError(true);
                                    }}
                                />
                            ) : null}
                        </View>

                        {/* Interactive Zoom Controls */}
                        <View style={styles.zoomControls}>
                            <TouchableOpacity style={styles.zoomBtn} onPress={zoomOut}>
                                <Ionicons name="remove" size={22} color="#FFF" />
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.zoomBtn} onPress={resetZoom}>
                                <Text style={styles.zoomBtnText}>Reset</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.zoomBtn} onPress={zoomIn}>
                                <Ionicons name="add" size={22} color="#FFF" />
                            </TouchableOpacity>
                            <TouchableOpacity style={[styles.zoomBtn, { marginLeft: 16, backgroundColor: '#0EA5E9' }]} onPress={openInBrowser}>
                                <Ionicons name="download-outline" size={20} color="#FFF" />
                            </TouchableOpacity>
                        </View>
                    </View>
                </Modal>
            </View>
            );
};

            const styles = StyleSheet.create({
                container: {flex: 1, backgroundColor: '#F8FAFC' },
            header: {
                flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 16,
            paddingTop: Platform.OS === 'ios' ? 50 : 20,
            paddingBottom: 16,
            backgroundColor: '#FFF',
            borderBottomWidth: 1,
            borderBottomColor: '#F1F5F9'
    },
            backBtn: {width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 20 },
            addHeaderBtn: {width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 20 },
            headerTitle: {fontSize: 18, fontWeight: 'bold', color: '#1E293B' },
            centered: {flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
            loadingText: {marginTop: 12, fontSize: 14, color: '#64748B' },
            emptyContainer: {flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
            emptyTitle: {fontSize: 18, fontWeight: 'bold', color: '#1E293B', marginTop: 16, marginBottom: 8 },
            emptySubtitle: {fontSize: 14, color: '#64748B', textAlign: 'center', lineHeight: 20, marginBottom: 24 },
            createBtn: {backgroundColor: '#4F46E5', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 25 },
            createBtnText: {color: '#FFF', fontSize: 14, fontWeight: 'bold' },
            list: {padding: 16 },
            vaultCard: {
                flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: '#FFF',
            borderRadius: 16,
            padding: 14,
            marginBottom: 12,
            borderWidth: 1,
            borderColor: '#F1F5F9',
            elevation: 1,
            shadowColor: '#000',
            shadowOffset: {width: 0, height: 1 },
            shadowOpacity: 0.05,
            shadowRadius: 2,
    },
            cardLeft: {marginRight: 14 },
            fileIconBox: {
                width: 50,
            height: 50,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
    },
            cardCenter: {flex: 1 },
            cardTitle: {fontSize: 15, fontWeight: '700', color: '#1E293B', marginBottom: 4 },
            metaRow: {flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 },
            metaText: {fontSize: 12, color: '#64748B', fontWeight: '500' },
            descText: {fontSize: 12, color: '#64748B', marginTop: 6, fontStyle: 'italic' },
            cardRight: {width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
            deleteBtn: {width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
            modalOverlay: {flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
            modalContent: {height: '82%', backgroundColor: '#FFF', borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 20 },
            modalHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
            modalTitle: {fontSize: 18, fontWeight: 'bold', color: '#1E293B' },
            form: {flex: 1 },
            filePickerBtn: {
                alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 1.5,
            borderColor: '#4F46E5',
            borderStyle: 'dashed',
            borderRadius: 16,
            paddingVertical: 24,
            marginBottom: 20,
            backgroundColor: '#F8FAFC'
    },
            filePickerText: {fontSize: 13, color: '#4F46E5', fontWeight: 'bold', marginTop: 8, paddingHorizontal: 16, textAlign: 'center' },
            filePickerSize: {fontSize: 11, color: '#64748B', marginTop: 4 },
            input: {height: 48, borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12, paddingHorizontal: 14, fontSize: 14, color: '#1E293B', backgroundColor: '#F8FAFC', marginBottom: 14 },
            textArea: {height: 90, textAlignVertical: 'top', paddingVertical: 12 },
            progressContainer: {marginTop: 10, alignItems: 'center', width: '100%' },
            progressText: {fontSize: 13, color: '#475569', fontWeight: '500', marginBottom: 6 },
            progressBarBg: {height: 6, backgroundColor: '#E2E8F0', borderRadius: 3, width: '100%', overflow: 'hidden' },
            progressBarFill: {height: 6, backgroundColor: '#4F46E5', borderRadius: 3 },
            submitBtn: {backgroundColor: '#4F46E5', borderRadius: 14, paddingVertical: 15, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
            submitBtnText: {color: '#FFF', fontSize: 15, fontWeight: 'bold' },
            // Zoom styles
            zoomContainer: {flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'space-between' },
            zoomHeader: {
                flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 20,
            paddingTop: Platform.OS === 'ios' ? 50 : 20,
            paddingBottom: 16
    },
            zoomTitle: {color: '#FFF', fontSize: 16, fontWeight: 'bold', flex: 1, marginRight: 16 },
            closeBtn: {width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.1)' },
            zoomBody: {flex: 1, width: '100%', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
            zoomImage: {width: width - 16, height: height * 0.72, resizeMode: 'contain' },
            zoomControls: {
                flexDirection: 'row',
            justifyContent: 'center',
            alignItems: 'center',
            paddingBottom: Platform.OS === 'ios' ? 40 : 24,
            paddingTop: 16,
            backgroundColor: 'rgba(0,0,0,0.6)'
    },
            zoomBtn: {
                paddingHorizontal: 16,
            paddingVertical: 10,
            borderRadius: 20,
            backgroundColor: 'rgba(255,255,255,0.15)',
            marginHorizontal: 6,
            alignItems: 'center',
            justifyContent: 'center'
    },
            zoomBtnText: {color: '#FFF', fontSize: 13, fontWeight: 'bold' }
});

            export default PrescriptionVaultScreen;
