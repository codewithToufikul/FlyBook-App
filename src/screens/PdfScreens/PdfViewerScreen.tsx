import React, { useState } from 'react';
import { View, StyleSheet, Alert, Platform, TouchableOpacity, Text, ActivityIndicator } from 'react-native';
import { WebView } from 'react-native-webview';
import CustomHeader from '../../components/common/CustomHeader';
import { useTheme } from '../../contexts/ThemeContext';
import RNFS from 'react-native-fs';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Returns true if the URL is a local/private IP — Google Docs Viewer won't work for these */
const isLocalUrl = (url: string) =>
    url.includes('192.168.') ||
    url.includes('10.0.') ||
    url.includes('172.16.') ||
    url.includes('localhost') ||
    url.includes('127.0.0.1');

const PdfViewerScreen = ({ route, navigation }: any) => {
    const { pdfUrl, title, ticketNumber } = route.params || {};
    const { isDark } = useTheme();
    const insets = useSafeAreaInsets();
    const [downloading, setDownloading] = useState(false);
    const [webLoading, setWebLoading] = useState(true);
    const [webError, setWebError] = useState(false);

    // For local IPs, use direct URL (no Google Docs). For public URLs, wrap in Docs viewer on Android.
    const viewerUrl = React.useMemo(() => {
        if (!pdfUrl) return '';
        if (isLocalUrl(pdfUrl) || Platform.OS === 'ios') return pdfUrl;
        return `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(pdfUrl)}`;
    }, [pdfUrl]);

    const handleDownload = async () => {
        if (!pdfUrl) {
            Alert.alert('⚠️ Error', 'PDF URL is missing');
            return;
        }
        setDownloading(true);
        const fileName = `FlyBook_Ticket_${ticketNumber || Date.now()}.pdf`;
        const primaryPath = Platform.OS === 'android'
            ? `${RNFS.DownloadDirectoryPath}/${fileName}`
            : `${RNFS.DocumentDirectoryPath}/${fileName}`;

        try {
            const result = await RNFS.downloadFile({
                fromUrl: pdfUrl,
                toFile: primaryPath,
                background: true,
            }).promise;

            if (result.statusCode === 200) {
                Alert.alert(
                    '✅ ডাউনলোড সম্পন্ন!',
                    Platform.OS === 'android'
                        ? `Downloads ফোল্ডারে সেভ হয়েছে:\n${fileName}`
                        : `Files-এ সেভ হয়েছে:\n${fileName}`
                );
                return;
            }
            throw new Error(`HTTP Status ${result.statusCode}`);
        } catch (err: any) {
            if (Platform.OS === 'android' && RNFS.ExternalDirectoryPath) {
                try {
                    const fallbackPath = `${RNFS.ExternalDirectoryPath}/${fileName}`;
                    const fallbackRes = await RNFS.downloadFile({ fromUrl: pdfUrl, toFile: fallbackPath }).promise;
                    if (fallbackRes.statusCode === 200) {
                        Alert.alert('✅ ডাউনলোড সম্পন্ন!', `ফাইলটি সেভ হয়েছে:\n${fallbackPath}`);
                        return;
                    }
                } catch {}
            }
            Alert.alert('❌ Download Error', `${err?.message || err}`);
        } finally {
            setDownloading(false);
        }
    };

    if (!pdfUrl) {
        return (
            <View style={[styles.container, isDark && styles.containerDark]}>
                <CustomHeader title="PDF Viewer" showMenuIcon={false} showBackButton={true} />
                <View style={styles.errorBox}>
                    <Ionicons name="alert-circle-outline" size={48} color="#EF4444" />
                    <Text style={styles.errorText}>PDF URL is missing</Text>
                </View>
            </View>
        );
    }

    return (
        <View style={[styles.container, isDark && styles.containerDark]}>
            <CustomHeader
                title={title || 'PDF Viewer'}
                showMenuIcon={false}
                showBackButton={true}
                rightComponent={
                    <TouchableOpacity
                        onPress={handleDownload}
                        disabled={downloading}
                        style={styles.downloadBtn}
                        activeOpacity={0.7}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                        {downloading
                            ? <ActivityIndicator size="small" color="#fff" />
                            : <Ionicons name="download-outline" size={18} color="#fff" />
                        }
                        <Text style={styles.downloadText} numberOfLines={1}>
                            {downloading ? 'Saving...' : 'Download'}
                        </Text>
                    </TouchableOpacity>
                }
            />

            <View style={styles.content}>
                {webError ? (
                    <View style={styles.errorBox}>
                        <Ionicons name="document-text-outline" size={56} color="#94A3B8" />
                        <Text style={[styles.errorText, { marginBottom: 8 }]}>PDF লোড হয়নি।</Text>
                        <TouchableOpacity onPress={handleDownload} style={styles.downloadBtn2}>
                            <Ionicons name="download-outline" size={16} color="#fff" />
                            <Text style={styles.downloadText}>ডাউনলোড করে দেখুন</Text>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <WebView
                        source={{ uri: viewerUrl }}
                        style={{ flex: 1 }}
                        startInLoadingState={true}
                        onLoadStart={() => setWebLoading(true)}
                        onLoadEnd={() => setWebLoading(false)}
                        onError={(e) => {
                            setWebError(true);
                            setWebLoading(false);
                            console.error('WebView PDF error:', e.nativeEvent);
                        }}
                        renderLoading={() => (
                            <View style={styles.loaderBox}>
                                <ActivityIndicator size="large" color="#0D9488" />
                                <Text style={{ marginTop: 10, color: '#6B7280' }}>PDF লোড হচ্ছে...</Text>
                            </View>
                        )}
                        scalesPageToFit={true}
                        originWhitelist={['*']}
                        allowsFullscreenVideo={true}
                        mixedContentMode="always"
                    />
                )}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#FFFFFF' },
    containerDark: { backgroundColor: '#0f172a' },
    content: { flex: 1 },
    downloadBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5,
        paddingHorizontal: 12,
        paddingVertical: 7,
        backgroundColor: '#0D9488',
        borderRadius: 8,
        flexShrink: 0,
    },
    downloadBtn2: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: '#0D9488',
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 10,
        marginTop: 12,
    },
    downloadText: { color: '#fff', fontSize: 13, fontWeight: '600' },
    loaderBox: {
        position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
        justifyContent: 'center', alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.9)', zIndex: 1,
    },
    errorBox: {
        flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 8,
    },
    errorText: { color: '#EF4444', fontSize: 15, fontWeight: '600' },
});

export default PdfViewerScreen;
