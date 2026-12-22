import React, { useState, useEffect, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    TextInput,
    ScrollView,
    ActivityIndicator,
    Alert,
    Platform,
    KeyboardAvoidingView
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import RNFS from 'react-native-fs';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { useSocket } from '../../contexts/SocketContext';
import { get, post, BASE_URL } from '../../services/api';
import { openLink } from '../../utils/openLink';

interface HospitalLiveServiceViewProps {
    navigation: any;
    initialHospitalTab?: 'consultation' | 'tickets';
    route?: any;
}

export const HospitalLiveServiceView: React.FC<HospitalLiveServiceViewProps> = ({
    navigation,
    initialHospitalTab,
    route
}) => {
    const { isDark } = useTheme();
    const { user } = useAuth();
    const { socket, isConnected } = useSocket();
    const scrollViewRef = useRef<ScrollView>(null);

    // States
    const [loading, setLoading] = useState(true);
    const [activeConversation, setActiveConversation] = useState<any>(null);
    const [messages, setMessages] = useState<any[]>([]);
    const [inputText, setInputText] = useState('');
    const [sending, setSending] = useState(false);
    const [myTickets, setMyTickets] = useState<any[]>([]);
    const [subTab, setSubTab] = useState<'consultation' | 'tickets'>(
        initialHospitalTab || route?.params?.hospitalTab || 'consultation'
    );

    // Sync subTab if incoming props or route params change
    useEffect(() => {
        const targetTab = initialHospitalTab || route?.params?.hospitalTab;
        if (targetTab && (targetTab === 'consultation' || targetTab === 'tickets')) {
            setSubTab(targetTab);
        }
    }, [initialHospitalTab, route?.params?.hospitalTab]);

    // New Request Form State
    const [problemText, setProblemText] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('General Consultation');
    const [locationPref, setLocationPref] = useState('Dhaka');
    const [startingSession, setStartingSession] = useState(false);

    const categories = [
        'General Consultation',
        'Cardiology',
        'Medicine & Diabetes',
        'Gynecology',
        'Neurology',
        'Orthopedics',
        'Diagnostic Tests',
        'Emergency'
    ];

    // 1. Check for Active Conversation and Fetch Tickets
    useEffect(() => {
        loadActiveSession();
        loadTickets();
    }, []);

    const loadActiveSession = async () => {
        setLoading(true);
        try {
            const res = await get<any>('/api/my-hospital/conversations/my-active');
            if (res.success && res.data) {
                setActiveConversation(res.data);
                fetchMessages(res.data._id);
            } else {
                setActiveConversation(null);
            }
        } catch (error) {
            console.error('Error loading active hospital session:', error);
        } finally {
            setLoading(false);
        }
    };

    const loadTickets = async () => {
        try {
            const res = await get<any>('/api/my-hospital/tickets/my-tickets');
            if (res.success && Array.isArray(res.data)) {
                setMyTickets(res.data);
            }
        } catch (err) {
            console.error('Error fetching my tickets:', err);
        }
    };

    const fetchMessages = async (convId: string) => {
        try {
            const res = await get<any>(`/api/my-hospital/conversations/${convId}/messages`);
            if (res.success && Array.isArray(res.data)) {
                setMessages(res.data);
            }
        } catch (err) {
            console.error('Error fetching messages:', err);
        }
    };

    // 2. Socket Listeners
    useEffect(() => {
        if (!socket || !activeConversation) return;

        socket.emit('hospital:join_session', {
            conversationId: activeConversation._id,
            userId: user?._id
        });

        const handleNewMessage = (msg: any) => {
            if (String(msg.conversationId) === String(activeConversation._id)) {
                setMessages((prev) => [...prev, msg]);
                setTimeout(() => {
                    scrollViewRef.current?.scrollToEnd({ animated: true });
                }, 100);
            }
        };

        const handleTicketCreated = (data: any) => {
            if (data.ticket) {
                setMyTickets((prev) => {
                    if (prev.some((t) => String(t._id) === String(data.ticket._id))) return prev;
                    return [data.ticket, ...prev];
                });
            }
            loadTickets();

            if (String(data.ticket?.conversationId) === String(activeConversation._id) && data.message) {
                setMessages((prev) => {
                    if (prev.some((m) => String(m._id) === String(data.message._id))) return prev;
                    return [...prev, data.message];
                });
                setTimeout(() => {
                    scrollViewRef.current?.scrollToEnd({ animated: true });
                }, 100);
            }

            Alert.alert(
                '🎉 Appointment Ticket Issued!',
                `Your ticket #${data.ticket?.ticketNumber} for ${data.ticket?.doctorName} is ready.`,
                [
                    { text: 'View in My Tickets', onPress: () => setSubTab('tickets') },
                    { text: 'Stay Here', style: 'cancel' }
                ]
            );
        };

        const handleStatusChange = (data: any) => {
            if (String(data.conversationId) === String(activeConversation._id)) {
                setActiveConversation((prev: any) => ({ ...prev, status: data.status }));
            }
        };

        socket.on('hospital:new_message', handleNewMessage);
        socket.on('hospital:ticket_created', handleTicketCreated);
        socket.on('hospital:status_change', handleStatusChange);

        return () => {
            socket.off('hospital:new_message', handleNewMessage);
            socket.off('hospital:ticket_created', handleTicketCreated);
            socket.off('hospital:status_change', handleStatusChange);
        };
    }, [socket, activeConversation]);

    // 3. Start New Consultation Session
    const handleStartConsultation = async () => {
        if (!problemText.trim()) {
            Alert.alert('Required', 'Please describe your medical problem or requirement.');
            return;
        }

        setStartingSession(true);
        try {
            const payload = {
                initialMessage: problemText.trim(),
                problemCategory: selectedCategory,
                locationPreference: locationPref
            };
            const res = await post<any>('/api/my-hospital/conversations/init', payload);
            if (res.success && res.data) {
                setActiveConversation(res.data);
                fetchMessages(res.data._id);
                setProblemText('');
            } else {
                Alert.alert('Error', res.message || 'Failed to start consultation session');
            }
        } catch {
            Alert.alert('Error', 'Something went wrong. Please try again.');
        } finally {
            setStartingSession(false);
        }
    };

    // 4. Send Message from User
    const handleSendMessage = async () => {
        if (!inputText.trim() || !activeConversation) return;

        const text = inputText.trim();
        setInputText('');
        setSending(true);

        const payload = {
            conversationId: activeConversation._id,
            senderId: user?._id || (user as any)?.id,
            senderName: user?.name || 'User',
            senderRole: 'user',
            text,
            messageType: 'text'
        };

        if (socket && isConnected) {
            socket.emit('hospital:send_message', payload, (ack: any) => {
                if (!ack || !ack.success) {
                    post<any>(`/api/my-hospital/conversations/${activeConversation._id}/messages`, payload).then((res) => {
                        if (res.success && res.data) {
                            setMessages((prev) => {
                                if (prev.some((m) => String(m._id) === String(res.data._id))) return prev;
                                return [...prev, res.data];
                            });
                        }
                    });
                }
            });
            setSending(false);
        } else {
            try {
                const res = await post<any>(`/api/my-hospital/conversations/${activeConversation._id}/messages`, payload);
                if (res.success && res.data) {
                    setMessages((prev) => {
                        if (prev.some((m) => String(m._id) === String(res.data._id))) return prev;
                        return [...prev, res.data];
                    });
                }
            } catch (err) {
                Alert.alert('Error', 'Failed to send message');
            } finally {
                setSending(false);
            }
        }
    };

    const resolveTicketPdfUrl = (relativeUrl: string) => {
        if (!relativeUrl) return '';
        if (relativeUrl.startsWith('http://') || relativeUrl.startsWith('https://')) {
            if (relativeUrl.includes('localhost') || relativeUrl.includes('192.168.') || relativeUrl.includes('10.0.2.2')) {
                const pathPart = relativeUrl.replace(/^https?:\/\/[^/]+/, '');
                return `https://api.flybook.com.bd${pathPart}`;
            }
            return relativeUrl;
        }
        const cleanPath = relativeUrl.startsWith('/') ? relativeUrl : `/${relativeUrl}`;
        return `https://api.flybook.com.bd${cleanPath}`;
    };

    // 5. In-App View PDF — opens PdfViewerScreen with download button
    const handleViewPDF = (relativeUrl: string, title?: string, ticketNumber?: string) => {
        const fullUrl = resolveTicketPdfUrl(relativeUrl);
        if (!fullUrl) {
            Alert.alert('⚠️ Error', 'Ticket PDF not available');
            return;
        }
        navigation.navigate('PdfViewer' as never, {
            pdfUrl: fullUrl,
            title: title || 'Hospital Circle',
            ticketNumber,
        } as never);
    };

    // 6. Direct Device Download PDF
    const handleDownloadPDF = async (relativeUrl: string, ticketNumber?: string) => {
        const fullUrl = resolveTicketPdfUrl(relativeUrl);
        if (!fullUrl) {
            Alert.alert('⚠️ Error', 'Ticket PDF not available');
            return;
        }
        const fileName = `FlyBook_Ticket_${ticketNumber || Date.now()}.pdf`;
        const primaryDir = Platform.OS === 'android'
            ? RNFS.DownloadDirectoryPath
            : RNFS.DocumentDirectoryPath;
        const primaryPath = `${primaryDir}/${fileName}`;

        try {
            const result = await RNFS.downloadFile({ fromUrl: fullUrl, toFile: primaryPath }).promise;
            if (result.statusCode === 200) {
                Alert.alert('✅ ডাউনলোড সম্পন্ন!',
                    Platform.OS === 'android'
                        ? `Downloads ফোল্ডারে সেভ হয়েছে:\n${fileName}`
                        : `Files-এ সেভ হয়েছে:\n${fileName}`,
                    [
                        { text: 'View', onPress: () => handleViewPDF(fullUrl, `Ticket ${ticketNumber || ''}`, ticketNumber) },
                        { text: 'OK' }
                    ]
                );
                return;
            }
            throw new Error(`HTTP Status ${result.statusCode}`);
        } catch (err: any) {
            // Fallback to app external/documents directory on Android scoped storage restrictions
            if (Platform.OS === 'android' && RNFS.ExternalDirectoryPath) {
                try {
                    const fallbackPath = `${RNFS.ExternalDirectoryPath}/${fileName}`;
                    const fallbackRes = await RNFS.downloadFile({ fromUrl: fullUrl, toFile: fallbackPath }).promise;
                    if (fallbackRes.statusCode === 200) {
                        Alert.alert('✅ ডাউনলোড সম্পন্ন!',
                            `ফাইলটি সেভ হয়েছে:\n${fallbackPath}`,
                            [
                                { text: 'View', onPress: () => handleViewPDF(fullUrl, `Ticket ${ticketNumber || ''}`, ticketNumber) },
                                { text: 'OK' }
                            ]
                        );
                        return;
                    }
                } catch { }
            }
            Alert.alert('❌ Download Error', `${err?.message || err}`);
        }
    };

    // 7. Accept Suggestion & Notify Admin
    const handleAcceptSuggestion = (suggestionMeta: any) => {
        const text = `I accept the recommendation for ${suggestionMeta.doctorName} at ${suggestionMeta.hospitalName}. Please issue my appointment ticket!`;
        setInputText(text);
    };

    if (loading) {
        return (
            <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color="#0D9488" />
                <Text style={[styles.loadingText, isDark && { color: '#94A3B8' }]}>
                    Connecting to FlyBook Hospital Desk...
                </Text>
            </View>
        );
    }

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={[styles.container, isDark && { backgroundColor: '#0B1120' }]}
        >
            {/* Sub-Tabs: Live Desk vs My Tickets */}
            <View style={[styles.subTabBar, isDark && { backgroundColor: '#1E293B', borderColor: '#334155' }]}>
                <TouchableOpacity
                    onPress={() => setSubTab('consultation')}
                    style={[
                        styles.subTabButton,
                        subTab === 'consultation' && styles.subTabButtonActive,
                    ]}
                >
                    <Ionicons
                        name="chatbubbles"
                        size={16}
                        color={subTab === 'consultation' ? '#0D9488' : isDark ? '#94A3B8' : '#64748B'}
                    />
                    <Text
                        style={[
                            styles.subTabText,
                            subTab === 'consultation' && styles.subTabTextActive,
                            isDark && subTab !== 'consultation' && { color: '#94A3B8' },
                        ]}
                    >
                        Live Consultation
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={() => setSubTab('tickets')}
                    style={[
                        styles.subTabButton,
                        subTab === 'tickets' && styles.subTabButtonActive,
                    ]}
                >
                    <Ionicons
                        name="receipt"
                        size={16}
                        color={subTab === 'tickets' ? '#0D9488' : isDark ? '#94A3B8' : '#64748B'}
                    />
                    <Text
                        style={[
                            styles.subTabText,
                            subTab === 'tickets' && styles.subTabTextActive,
                            isDark && subTab !== 'tickets' && { color: '#94A3B8' },
                        ]}
                    >
                        Hospital Circle ({myTickets.length})
                    </Text>
                </TouchableOpacity>
            </View>

            {/* TAB 1: HOSPITAL CIRCLE LIST */}
            {subTab === 'tickets' && (
                <ScrollView contentContainerStyle={styles.scrollContent}>
                    <Text style={[styles.sectionTitle, isDark && { color: '#F1F5F9' }]}>
                        Issued Hospital Circle Passes
                    </Text>
                    {myTickets.length === 0 ? (
                        <View style={[styles.emptyCard, isDark && { backgroundColor: '#1E293B' }]}>
                            <Ionicons name="document-text-outline" size={40} color="#94A3B8" />
                            <Text style={[styles.emptyCardTitle, isDark && { color: '#F1F5F9' }]}>
                                No Hospital Circle Passes Yet
                            </Text>
                            <Text style={[styles.emptyCardSub, isDark && { color: '#94A3B8' }]}>
                                Start a Live Consultation to get personalized doctor suggestions and discounted tickets.
                            </Text>
                        </View>
                    ) : (
                        myTickets.map((ticket) => (
                            <View
                                key={ticket._id}
                                style={[styles.ticketListCard, isDark && { backgroundColor: '#1E293B', borderColor: '#334155' }]}
                            >
                                <View style={styles.ticketCardHeader}>
                                    <View>
                                        <Text style={styles.ticketNumberText}>{ticket.ticketNumber}</Text>
                                        <Text style={[styles.ticketDocName, isDark && { color: '#F8FAFC' }]}>
                                            {ticket.doctorName}
                                        </Text>
                                        <Text style={[styles.ticketHospName, isDark && { color: '#94A3B8' }]}>
                                            🏥 {ticket.hospitalName}
                                        </Text>
                                    </View>
                                    <View style={styles.statusBadge}>
                                        <Text style={styles.statusBadgeText}>
                                            {(ticket.status || 'CONFIRMED').toUpperCase()}
                                        </Text>
                                    </View>
                                </View>

                                <View style={styles.ticketDivider} />

                                <View style={styles.ticketDetailsRow}>
                                    <View>
                                        <Text style={styles.ticketLabel}>Appointment Date</Text>
                                        <Text style={[styles.ticketVal, isDark && { color: '#F1F5F9' }]}>
                                            📅 {ticket.appointmentDate}
                                        </Text>
                                    </View>
                                    <View style={{ alignItems: 'flex-end' }}>
                                        <Text style={styles.ticketLabel}>FlyBook Privilege</Text>
                                        <View style={styles.ticketDiscountBadge}>
                                            <Text style={styles.ticketDiscountBadgeText}>
                                                🏷️ {ticket.discountPercent || 0}% Discount
                                            </Text>
                                        </View>
                                    </View>
                                </View>

                                {ticket.specialInstructions ? (
                                    <View style={{
                                        marginTop: 10,
                                        backgroundColor: isDark ? 'rgba(245, 158, 11, 0.12)' : '#FFFBEB',
                                        borderLeftWidth: 3,
                                        borderLeftColor: '#D97706',
                                        borderRadius: 8,
                                        paddingHorizontal: 10,
                                        paddingVertical: 8,
                                    }}>
                                        <Text style={{ fontSize: 10, fontWeight: '800', color: isDark ? '#FBBF24' : '#92400E', marginBottom: 2 }}>
                                            বিশেষ নির্দেশনা / Special Note
                                        </Text>
                                        <Text style={{ fontSize: 12, color: isDark ? '#FDE68A' : '#1E293B', lineHeight: 17 }}>
                                            {ticket.specialInstructions}
                                        </Text>
                                    </View>
                                ) : null}

                                {ticket.pdfUrl && (
                                    <View style={styles.ticketActionButtonsRow}>
                                        <TouchableOpacity
                                            onPress={() => handleViewPDF(ticket.pdfUrl, `Ticket ${ticket.ticketNumber || ''}`, ticket.ticketNumber)}
                                            style={[styles.pdfViewBtn, isDark && { backgroundColor: '#0F172A', borderColor: '#334155' }]}
                                        >
                                            <Ionicons name="eye-outline" size={16} color="#0D9488" />
                                            <Text style={styles.pdfViewBtnText}>View Hospital Circle</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            onPress={() => handleDownloadPDF(ticket.pdfUrl, ticket.ticketNumber)}
                                            style={styles.pdfDownloadBtn}
                                        >
                                            <Ionicons name="download-outline" size={16} color="#FFFFFF" />
                                            <Text style={styles.pdfDownloadBtnText}>Download</Text>
                                        </TouchableOpacity>
                                    </View>
                                )}
                            </View>
                        ))
                    )}
                </ScrollView>
            )}

            {/* TAB 2: CONSULTATION (NO ACTIVE SESSION: REQUEST FORM) */}
            {subTab === 'consultation' && !activeConversation && (
                <ScrollView contentContainerStyle={styles.scrollContent}>
                    {/* Hero Card */}
                    <View style={[styles.heroCard, isDark && { backgroundColor: '#134E4A' }]}>
                        <View style={styles.heroBadge}>
                            <View style={styles.pulseDot} />
                            <Text style={styles.heroBadgeText}>24/7 LIVE HOSPITAL SUPPORT</Text>
                        </View>
                        <Text style={styles.heroTitle}>Connect Directly with Hospital Desk</Text>
                        <Text style={styles.heroSubtitle}>
                            Tell us your medical problem or preference. Our admin desk will suggest the best doctor,
                            hospital and generate a discounted referral ticket for you instantly.
                        </Text>
                    </View>

                    {/* Request Form */}
                    <View style={[styles.formCard, isDark && { backgroundColor: '#1E293B', borderColor: '#334155' }]}>
                        <Text style={[styles.formLabel, isDark && { color: '#F1F5F9' }]}>
                            1. Describe your medical condition / requirements *
                        </Text>
                        <TextInput
                            style={[
                                styles.multilineInput,
                                isDark && { backgroundColor: '#0F172A', color: '#F8FAFC', borderColor: '#334155' }
                            ]}
                            placeholder="e.g. Chest discomfort, looking for a cardiology specialist in Dhanmondi..."
                            placeholderTextColor="#94A3B8"
                            multiline
                            numberOfLines={4}
                            value={problemText}
                            onChangeText={setProblemText}
                        />

                        <Text style={[styles.formLabel, { marginTop: 14 }, isDark && { color: '#F1F5F9' }]}>
                            2. Specialty Department
                        </Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
                            {categories.map((cat) => (
                                <TouchableOpacity
                                    key={cat}
                                    onPress={() => setSelectedCategory(cat)}
                                    style={[
                                        styles.categoryChip,
                                        selectedCategory === cat && styles.categoryChipActive,
                                        isDark && selectedCategory !== cat && { backgroundColor: '#0F172A', borderColor: '#334155' }
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.categoryChipText,
                                            selectedCategory === cat && styles.categoryChipTextActive,
                                            isDark && selectedCategory !== cat && { color: '#94A3B8' }
                                        ]}
                                    >
                                        {cat}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>

                        <Text style={[styles.formLabel, { marginTop: 14 }, isDark && { color: '#F1F5F9' }]}>
                            3. Location Preference
                        </Text>
                        <TextInput
                            style={[
                                styles.singleInput,
                                isDark && { backgroundColor: '#0F172A', color: '#F8FAFC', borderColor: '#334155' }
                            ]}
                            placeholder="e.g. Dhanmondi, Dhaka / Gulshan / Any"
                            placeholderTextColor="#94A3B8"
                            value={locationPref}
                            onChangeText={setLocationPref}
                        />

                        <TouchableOpacity
                            onPress={handleStartConsultation}
                            disabled={startingSession}
                            style={[styles.primaryActionBtn, startingSession && { opacity: 0.7 }]}
                        >
                            {startingSession ? (
                                <ActivityIndicator color="#FFFFFF" />
                            ) : (
                                <>
                                    <Ionicons name="chatbubble-ellipses" size={18} color="#FFFFFF" />
                                    <Text style={styles.primaryActionBtnText}>Start Live Consultation</Text>
                                </>
                            )}
                        </TouchableOpacity>
                    </View>
                </ScrollView>
            )}

            {/* TAB 2: CONSULTATION (ACTIVE REAL-TIME CHAT) */}
            {subTab === 'consultation' && activeConversation && (
                <View style={styles.chatWrapper}>
                    {/* Live Support Header */}
                    <View style={[styles.chatHeaderBar, isDark && { backgroundColor: '#1E293B', borderBottomColor: '#334155' }]}>
                        <View style={styles.chatHeaderInfo}>
                            <View style={styles.onlineIndicator}>
                                <View style={styles.onlineDot} />
                            </View>
                            <View>
                                <Text style={[styles.chatHeaderTitle, isDark && { color: '#F8FAFC' }]}>
                                    Hospital Support Desk
                                </Text>
                                <Text style={[styles.chatHeaderSub, isDark && { color: '#94A3B8' }]}>
                                    Session Status: {activeConversation.status?.toUpperCase()}
                                </Text>
                            </View>
                        </View>

                        <TouchableOpacity
                            onPress={() => {
                                Alert.alert(
                                    'Emergency Hotline',
                                    'Call National Emergency 999 or Evercare Ambulance (+880 2 8431661)',
                                    [{ text: 'OK' }]
                                );
                            }}
                            style={styles.emergencyIconBtn}
                        >
                            <Ionicons name="call" size={16} color="#EF4444" />
                            <Text style={styles.emergencyBtnText}>Emergency</Text>
                        </TouchableOpacity>
                    </View>

                    {/* Messages Scroll Area */}
                    <ScrollView
                        ref={scrollViewRef}
                        contentContainerStyle={styles.chatMessagesArea}
                        onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
                    >
                        {messages.map((msg, index) => {
                            const isUser = msg.senderRole === 'user';
                            const isSuggestion = msg.messageType === 'hospital_suggestion';
                            const isTicket = msg.messageType === 'ticket_card';

                            return (
                                <View
                                    key={msg._id || index}
                                    style={[
                                        styles.messageRow,
                                        isUser ? styles.messageRowUser : styles.messageRowAdmin
                                    ]}
                                >
                                    {!isUser && (
                                        <View style={styles.adminAvatarCircle}>
                                            <Ionicons name="medkit" size={14} color="#0D9488" />
                                        </View>
                                    )}

                                    {/* Normal Text Message */}
                                    {!isSuggestion && !isTicket && (
                                        <View
                                            style={[
                                                styles.bubble,
                                                isUser
                                                    ? styles.userBubble
                                                    : [styles.adminBubble, isDark && { backgroundColor: '#1E293B', borderColor: '#334155' }]
                                            ]}
                                        >
                                            <Text
                                                style={[
                                                    isUser ? styles.userBubbleText : [styles.adminBubbleText, isDark && { color: '#F1F5F9' }]
                                                ]}
                                            >
                                                {msg.text}
                                            </Text>
                                            <Text
                                                style={[
                                                    styles.bubbleTime,
                                                    isUser ? styles.userBubbleTime : styles.adminBubbleTime
                                                ]}
                                            >
                                                {new Date(msg.createdAt).toLocaleTimeString([], {
                                                    hour: '2-digit',
                                                    minute: '2-digit'
                                                })}
                                            </Text>
                                        </View>
                                    )}

                                    {/* Structured Suggestion Card */}
                                    {isSuggestion && (
                                        <View
                                            style={[
                                                styles.suggestionCard,
                                                isDark && { backgroundColor: '#1E293B', borderColor: '#0284C7' }
                                            ]}
                                        >
                                            <View style={styles.suggestionCardHeader}>
                                                <Ionicons name="person-circle" size={20} color="#0284C7" />
                                                <Text style={styles.suggestionTitle}>Specialist Doctor Recommendation</Text>
                                            </View>

                                            <Text style={[styles.suggDocName, isDark && { color: '#F8FAFC' }]}>
                                                {msg.metadata?.doctorName}
                                            </Text>
                                            <Text style={styles.suggSpecialty}>{msg.metadata?.doctorSpecialty}</Text>
                                            <Text style={[styles.suggHospital, isDark && { color: '#94A3B8' }]}>
                                                🏥 {msg.metadata?.hospitalName}
                                            </Text>

                                            <View style={styles.suggPriceRow}>
                                                <Text style={[styles.suggFee, isDark && { color: '#F1F5F9' }]}>
                                                    Fee: BDT {msg.metadata?.consultationFee}
                                                </Text>
                                                <View style={styles.discountPill}>
                                                    <Text style={styles.discountPillText}>
                                                        {msg.metadata?.discountPercent}% FlyBook Discount
                                                    </Text>
                                                </View>
                                            </View>

                                            <TouchableOpacity
                                                onPress={() => handleAcceptSuggestion(msg.metadata)}
                                                style={styles.acceptSuggBtn}
                                            >
                                                <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />
                                                <Text style={styles.acceptSuggBtnText}>Accept & Request Hospital Circle</Text>
                                            </TouchableOpacity>
                                        </View>
                                    )}

                                    {/* Generated Ticket Card */}
                                    {isTicket && (
                                        <View style={styles.ticketBubbleCard}>
                                            <View style={styles.ticketBubbleHeader}>
                                                <Ionicons name="medical" size={18} color="#FDE047" />
                                                <Text style={styles.ticketBubbleHeaderTitle}>HOSPITAL CIRCLE</Text>
                                            </View>
                                            <Text style={styles.ticketBubbleNo}>{msg.metadata?.ticketNumber}</Text>

                                            <View style={styles.ticketBubbleBody}>
                                                <Text style={styles.ticketBubbleDoc}>{msg.metadata?.doctorName}</Text>
                                                <Text style={styles.ticketBubbleHosp}>🏥 {msg.metadata?.hospitalName}</Text>
                                                <View style={styles.ticketBubbleGrid}>
                                                    <View>
                                                        <Text style={styles.tbGridLabel}>Date</Text>
                                                        <Text style={styles.tbGridVal}>{msg.metadata?.appointmentDate}</Text>
                                                    </View>
                                                    <View style={{ alignItems: 'flex-end' }}>
                                                        <Text style={styles.tbGridLabel}>FlyBook Privilege</Text>
                                                        <Text style={styles.tbGridValHighlight}>
                                                            {msg.metadata?.discountPercent || 0}% Discount
                                                        </Text>
                                                    </View>
                                                </View>
                                                {msg.metadata?.specialInstructions ? (
                                                    <View style={{
                                                        marginTop: 8,
                                                        backgroundColor: 'rgba(255, 251, 235, 0.95)',
                                                        borderLeftWidth: 3,
                                                        borderLeftColor: '#D97706',
                                                        borderRadius: 6,
                                                        paddingHorizontal: 8,
                                                        paddingVertical: 6,
                                                    }}>
                                                        <Text style={{ fontSize: 10, fontWeight: '800', color: '#92400E' }}>
                                                            বিশেষ নির্দেশনা:
                                                        </Text>
                                                        <Text style={{ fontSize: 11.5, color: '#1E293B', marginTop: 1 }}>
                                                            {msg.metadata.specialInstructions}
                                                        </Text>
                                                    </View>
                                                ) : null}
                                            </View>

                                            {msg.metadata?.pdfUrl && (
                                                <View style={styles.ticketBubbleActionsRow}>
                                                    <TouchableOpacity
                                                        onPress={() => handleViewPDF(msg.metadata.pdfUrl, `Ticket ${msg.metadata?.ticketNumber || ''}`, msg.metadata?.ticketNumber)}
                                                        style={styles.tbViewBtn}
                                                    >
                                                        <Ionicons name="eye" size={15} color="#0F766E" />
                                                        <Text style={styles.tbViewBtnText}>View Hospital Circle</Text>
                                                    </TouchableOpacity>
                                                    <TouchableOpacity
                                                        onPress={() => handleDownloadPDF(msg.metadata.pdfUrl, msg.metadata?.ticketNumber)}
                                                        style={styles.tbDownloadBtn}
                                                    >
                                                        <Ionicons name="download" size={15} color="#FFFFFF" />
                                                        <Text style={styles.tbDownloadBtnText}>Download</Text>
                                                    </TouchableOpacity>
                                                </View>
                                            )}
                                        </View>
                                    )}
                                </View>
                            );
                        })}
                    </ScrollView>

                    {/* Chat Input Bar */}
                    <View style={[styles.chatInputBar, isDark && { backgroundColor: '#1E293B', borderTopColor: '#334155' }]}>
                        <TextInput
                            style={[
                                styles.chatTextInput,
                                isDark && { backgroundColor: '#0F172A', color: '#F8FAFC', borderColor: '#334155' }
                            ]}
                            placeholder="Type symptom, preference, or reply..."
                            placeholderTextColor="#94A3B8"
                            value={inputText}
                            onChangeText={setInputText}
                        />
                        <TouchableOpacity
                            onPress={handleSendMessage}
                            disabled={!inputText.trim() || sending}
                            style={[
                                styles.sendButton,
                                !inputText.trim() && { opacity: 0.5 }
                            ]}
                        >
                            <Ionicons name="send" size={16} color="#FFFFFF" />
                        </TouchableOpacity>
                    </View>
                </View>
            )}
        </KeyboardAvoidingView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F8FAFC',
    },
    centerContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
    },
    loadingText: {
        marginTop: 12,
        fontSize: 13,
        fontWeight: '600',
        color: '#64748B',
    },
    subTabBar: {
        flexDirection: 'row',
        backgroundColor: '#FFFFFF',
        borderBottomWidth: 1,
        borderColor: '#E2E8F0',
        paddingHorizontal: 12,
        paddingTop: 8,
    },
    subTabButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingVertical: 10,
        paddingHorizontal: 16,
        borderBottomWidth: 2,
        borderBottomColor: 'transparent',
    },
    subTabButtonActive: {
        borderBottomColor: '#0D9488',
    },
    subTabText: {
        fontSize: 13,
        fontWeight: '700',
        color: '#64748B',
    },
    subTabTextActive: {
        color: '#0D9488',
    },
    scrollContent: {
        padding: 16,
        paddingBottom: 40,
    },
    heroCard: {
        backgroundColor: '#0D9488',
        borderRadius: 20,
        padding: 18,
        marginBottom: 16,
    },
    heroBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: 'rgba(255,255,255,0.2)',
        alignSelf: 'flex-start',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        marginBottom: 8,
    },
    pulseDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: '#4ADE80',
    },
    heroBadgeText: {
        color: '#FFFFFF',
        fontSize: 10,
        fontWeight: '800',
        letterSpacing: 0.5,
    },
    heroTitle: {
        color: '#FFFFFF',
        fontSize: 18,
        fontWeight: '900',
        marginBottom: 6,
    },
    heroSubtitle: {
        color: '#CCFBF1',
        fontSize: 12,
        lineHeight: 18,
    },
    formCard: {
        backgroundColor: '#FFFFFF',
        borderRadius: 20,
        padding: 16,
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    formLabel: {
        fontSize: 13,
        fontWeight: '700',
        color: '#1E293B',
        marginBottom: 8,
    },
    multilineInput: {
        backgroundColor: '#F8FAFC',
        borderWidth: 1,
        borderColor: '#CBD5E1',
        borderRadius: 14,
        padding: 12,
        fontSize: 13,
        color: '#1E293B',
        textAlignVertical: 'top',
        minHeight: 90,
    },
    singleInput: {
        backgroundColor: '#F8FAFC',
        borderWidth: 1,
        borderColor: '#CBD5E1',
        borderRadius: 14,
        paddingHorizontal: 14,
        paddingVertical: 10,
        fontSize: 13,
        color: '#1E293B',
    },
    chipScroll: {
        flexDirection: 'row',
        marginBottom: 4,
    },
    categoryChip: {
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 12,
        backgroundColor: '#F1F5F9',
        marginRight: 8,
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    categoryChipActive: {
        backgroundColor: '#0D9488',
        borderColor: '#0D9488',
    },
    categoryChipText: {
        fontSize: 12,
        fontWeight: '600',
        color: '#64748B',
    },
    categoryChipTextActive: {
        color: '#FFFFFF',
    },
    primaryActionBtn: {
        backgroundColor: '#0D9488',
        borderRadius: 14,
        paddingVertical: 14,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 8,
        marginTop: 20,
        shadowColor: '#0D9488',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
        elevation: 4,
    },
    primaryActionBtnText: {
        color: '#FFFFFF',
        fontSize: 14,
        fontWeight: '800',
    },
    // Chat Area Styles
    chatWrapper: {
        flex: 1,
    },
    chatHeaderBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 10,
        backgroundColor: '#FFFFFF',
        borderBottomWidth: 1,
        borderColor: '#E2E8F0',
    },
    chatHeaderInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        flex: 1,
    },
    onlineIndicator: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#CCFBF1',
        alignItems: 'center',
        justifyContent: 'center',
    },
    onlineDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: '#10B981',
    },
    chatHeaderTitle: {
        fontSize: 13,
        fontWeight: '800',
        color: '#1E293B',
    },
    chatHeaderSub: {
        fontSize: 10,
        color: '#64748B',
        fontWeight: '600',
    },
    emergencyIconBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: '#FEF2F2',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 10,
    },
    emergencyBtnText: {
        color: '#EF4444',
        fontSize: 11,
        fontWeight: '800',
    },
    chatMessagesArea: {
        padding: 16,
        paddingBottom: 20,
    },
    messageRow: {
        flexDirection: 'row',
        marginVertical: 4,
        alignItems: 'flex-end',
    },
    messageRowUser: {
        justifyContent: 'flex-end',
    },
    messageRowAdmin: {
        justifyContent: 'flex-start',
    },
    adminAvatarCircle: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: '#CCFBF1',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 6,
        marginBottom: 2,
    },
    bubble: {
        maxWidth: '80%',
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 18,
    },
    userBubble: {
        backgroundColor: '#0D9488',
        borderBottomRightRadius: 2,
    },
    adminBubble: {
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        borderBottomLeftRadius: 2,
    },
    userBubbleText: {
        color: '#FFFFFF',
        fontSize: 13,
        lineHeight: 18,
    },
    adminBubbleText: {
        color: '#1E293B',
        fontSize: 13,
        lineHeight: 18,
    },
    bubbleTime: {
        fontSize: 9,
        marginTop: 4,
        alignSelf: 'flex-end',
    },
    userBubbleTime: {
        color: 'rgba(255,255,255,0.7)',
    },
    adminBubbleTime: {
        color: '#94A3B8',
    },
    // Suggestion Card
    suggestionCard: {
        backgroundColor: '#FFFFFF',
        borderRadius: 18,
        padding: 14,
        borderWidth: 1.5,
        borderColor: '#38BDF8',
        width: '88%',
        marginVertical: 4,
    },
    suggestionCardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: 6,
    },
    suggestionTitle: {
        fontSize: 11,
        fontWeight: '800',
        color: '#0284C7',
    },
    suggDocName: {
        fontSize: 14,
        fontWeight: '800',
        color: '#1E293B',
    },
    suggSpecialty: {
        fontSize: 11,
        color: '#0284C7',
        fontWeight: '600',
    },
    suggHospital: {
        fontSize: 11,
        color: '#64748B',
        marginTop: 3,
    },
    suggPriceRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 8,
        paddingTop: 8,
        borderTopWidth: 1,
        borderColor: '#F1F5F9',
    },
    suggFee: {
        fontSize: 12,
        fontWeight: '700',
        color: '#1E293B',
    },
    discountPill: {
        backgroundColor: '#CCFBF1',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
    },
    discountPillText: {
        color: '#0F766E',
        fontSize: 10,
        fontWeight: '800',
    },
    acceptSuggBtn: {
        backgroundColor: '#0284C7',
        borderRadius: 10,
        paddingVertical: 8,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 6,
        marginTop: 10,
    },
    acceptSuggBtnText: {
        color: '#FFFFFF',
        fontSize: 12,
        fontWeight: '700',
    },
    // Ticket Bubble Card
    ticketBubbleCard: {
        backgroundColor: '#0F766E',
        borderRadius: 18,
        padding: 14,
        width: '92%',
        marginVertical: 4,
    },
    ticketBubbleHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    ticketBubbleHeaderTitle: {
        color: '#FDE047',
        fontSize: 11,
        fontWeight: '900',
        letterSpacing: 0.5,
    },
    ticketBubbleNo: {
        color: '#CCFBF1',
        fontSize: 10,
        fontWeight: '700',
        marginTop: 2,
    },
    ticketBubbleBody: {
        backgroundColor: 'rgba(255,255,255,0.12)',
        borderRadius: 12,
        padding: 10,
        marginVertical: 8,
    },
    ticketBubbleDoc: {
        color: '#FFFFFF',
        fontSize: 13,
        fontWeight: '800',
    },
    ticketBubbleHosp: {
        color: '#CCFBF1',
        fontSize: 11,
        marginTop: 1,
    },
    ticketBubbleGrid: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 6,
        paddingTop: 6,
        borderTopWidth: 1,
        borderColor: 'rgba(255,255,255,0.15)',
    },
    tbGridLabel: {
        color: '#CCFBF1',
        fontSize: 9,
    },
    tbGridVal: {
        color: '#FFFFFF',
        fontSize: 11,
        fontWeight: '700',
    },
    tbGridValHighlight: {
        color: '#FDE047',
        fontSize: 12,
        fontWeight: '900',
    },
    ticketBubbleActionsRow: {
        flexDirection: 'row',
        gap: 8,
        marginTop: 4,
    },
    tbViewBtn: {
        flex: 1,
        backgroundColor: '#FFFFFF',
        borderRadius: 10,
        paddingVertical: 9,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 5,
    },
    tbViewBtnText: {
        color: '#0F766E',
        fontSize: 12,
        fontWeight: '800',
    },
    tbDownloadBtn: {
        flex: 1,
        backgroundColor: 'rgba(255, 255, 255, 0.22)',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.4)',
        paddingVertical: 9,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 5,
    },
    tbDownloadBtnText: {
        color: '#FFFFFF',
        fontSize: 12,
        fontWeight: '800',
    },
    // Chat Input Bar
    chatInputBar: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 10,
        backgroundColor: '#FFFFFF',
        borderTopWidth: 1,
        borderColor: '#E2E8F0',
        gap: 8,
    },
    chatTextInput: {
        flex: 1,
        backgroundColor: '#F1F5F9',
        borderRadius: 20,
        paddingHorizontal: 16,
        paddingVertical: 8,
        fontSize: 13,
        color: '#1E293B',
        maxHeight: 90,
    },
    sendButton: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: '#0D9488',
        alignItems: 'center',
        justifyContent: 'center',
    },
    // Tickets Tab Styles
    sectionTitle: {
        fontSize: 14,
        fontWeight: '800',
        color: '#1E293B',
        marginBottom: 12,
    },
    emptyCard: {
        backgroundColor: '#FFFFFF',
        borderRadius: 20,
        padding: 30,
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
    },
    emptyCardTitle: {
        fontSize: 15,
        fontWeight: '800',
        color: '#1E293B',
        marginTop: 10,
    },
    emptyCardSub: {
        fontSize: 12,
        color: '#64748B',
        textAlign: 'center',
        marginTop: 6,
        lineHeight: 18,
    },
    ticketListCard: {
        backgroundColor: '#FFFFFF',
        borderRadius: 18,
        padding: 16,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        marginBottom: 12,
    },
    ticketCardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
    },
    ticketNumberText: {
        fontSize: 10,
        fontWeight: '800',
        color: '#0D9488',
        letterSpacing: 0.5,
    },
    ticketDocName: {
        fontSize: 14,
        fontWeight: '800',
        color: '#1E293B',
        marginTop: 2,
    },
    ticketHospName: {
        fontSize: 11,
        color: '#64748B',
        marginTop: 1,
    },
    statusBadge: {
        backgroundColor: '#ECFDF5',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
    },
    statusBadgeText: {
        color: '#059669',
        fontSize: 9,
        fontWeight: '800',
    },
    ticketDivider: {
        height: 1,
        backgroundColor: '#F1F5F9',
        marginVertical: 12,
    },
    ticketDetailsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 14,
    },
    ticketLabel: {
        fontSize: 10,
        color: '#94A3B8',
        fontWeight: '600',
    },
    ticketVal: {
        fontSize: 12,
        fontWeight: '700',
        color: '#1E293B',
        marginTop: 2,
    },
    ticketDiscountBadge: {
        backgroundColor: '#ECFDF5',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
        marginTop: 2,
    },
    ticketDiscountBadgeText: {
        color: '#059669',
        fontSize: 11,
        fontWeight: '800',
    },
    ticketActionButtonsRow: {
        flexDirection: 'row',
        gap: 10,
    },
    pdfViewBtn: {
        flex: 1,
        backgroundColor: '#F0FDFA',
        borderWidth: 1,
        borderColor: '#0D9488',
        borderRadius: 12,
        paddingVertical: 10,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
    },
    pdfViewBtnText: {
        color: '#0D9488',
        fontSize: 12,
        fontWeight: '800',
    },
    pdfDownloadBtn: {
        flex: 1,
        backgroundColor: '#0D9488',
        borderRadius: 12,
        paddingVertical: 10,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
    },
    pdfDownloadBtnText: {
        color: '#FFFFFF',
        fontSize: 12,
        fontWeight: '800',
    },
});

export default HospitalLiveServiceView;
