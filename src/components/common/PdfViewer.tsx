import React, { useState } from 'react';
import {
    View,
    StyleSheet,
    ActivityIndicator,
    Text,
    Platform,
    Modal,
    TouchableOpacity,
    Alert,
    StatusBar,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import RNFS from 'react-native-fs';
import { useTheme } from '../../contexts/ThemeContext';

interface PdfViewerProps {
    uri: string;
    title?: string;
    /** If true, renders inline (no modal wrapper). Used by PdfViewerScreen */
    inline?: boolean;
}

/** Standalone in-app PDF viewer modal — open with PdfViewerModal */
export const PdfViewerModal: React.FC<{
    visible: boolean;
    uri: string;
    title?: string;
    ticketNumber?: string;
    onClose: () => void;
}> = ({ visible, uri, title, ticketNumber, onClose }) => {
    const { isDark } = useTheme();
    const insets = useSafeAreaInsets();
    const [downloading, setDownloading] = useState(false);
    const [webviewLoading, setWebviewLoading] = useState(true);
    const [webviewError, setWebviewError] = useState(false);

    const finalUri = React.useMemo(() => {
        if (!uri) return '';
        if (uri.includes('docs.google.com') || uri.startsWith('file://') || uri.startsWith('data:')) return uri;
        if (Platform.OS === 'android') return `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(uri)}`;
        return uri;
    }, [uri]);

    const handleDownload = async () => {
        if (!uri) return;
        setDownloading(true);
        try {
            const fileName = `FlyBook_Ticket_${ticketNumber || Date.now()}.pdf`;
            const destPath = Platform.OS === 'android'
                ? `${RNFS.DownloadDirectoryPath}/${fileName}`
                : `${RNFS.DocumentDirectoryPath}/${fileName}`;

            const result = await RNFS.downloadFile({
                fromUrl: uri,
                toFile: destPath,
                background: true,
                discretionary: true,
            }).promise;

            if (result.statusCode === 200) {
                Alert.alert(
                    '✅ ডাউনলোড সম্পন্ন!',
                    Platform.OS === 'android'
                        ? `ফাইলটি Downloads ফোল্ডারে সেভ হয়েছে:\n${fileName}`
                        : `ফাইলটি ডিভাইসে সেভ হয়েছে:\n${fileName}`,
                    [{ text: 'ঠিক আছে' }]
                );
            } else {
                Alert.alert('⚠️ ব্যর্থ', 'ডাউনলোড করা যায়নি। পুনরায় চেষ্টা করুন।');
            }
        } catch (err) {
            console.error('PDF Download error:', err);
            Alert.alert('⚠️ Error', 'ডাউনলোড করতে সমস্যা হয়েছে।');
        } finally {
            setDownloading(false);
        }
    };

    if (!visible) return null;

    return (
        <Modal
            visible={visible}
            animationType="slide"
            presentationStyle="fullScreen"
            onRequestClose={onClose}
            statusBarTranslucent
        >
            <StatusBar backgroundColor={isDark ? '#0f172a' : '#1e3a5f'} barStyle="light-content" />
            {/* Header */}
            <View style={[
                styles.modalHeader,
                { paddingTop: insets.top + 8 },
                isDark && { backgroundColor: '#0f172a', borderBottomColor: '#1e293b' }
            ]}>
                <TouchableOpacity onPress={onClose} style={styles.headerBtn}>
                    <Ionicons name="arrow-back" size={22} color="#fff" />
                </TouchableOpacity>

                <Text style={styles.modalTitle} numberOfLines={1}>
                    {title || 'Ticket'}
                </Text>

                <TouchableOpacity
                    onPress={handleDownload}
                    style={[styles.headerBtn, styles.downloadBtn]}
                    disabled={downloading}
                >
                    {downloading
                        ? <ActivityIndicator size="small" color="#fff" />
                        : <Ionicons name="download-outline" size={22} color="#fff" />
                    }
                    <Text style={styles.downloadBtnText}>
                        {downloading ? 'Saving...' : 'Download'}
                    </Text>
                </TouchableOpacity>
            </View>

            {/* WebView PDF */}
            <View style={[styles.webviewContainer, isDark && { backgroundColor: '#0f172a' }]}>
                {webviewError ? (
                    <View style={styles.errorContainer}>
                        <Ionicons name="document-text-outline" size={56} color="#94A3B8" />
                        <Text style={[styles.errorText, isDark && { color: '#94A3B8' }]}>
                            PDF লোড করা যায়নি।{'\n'}ডাউনলোড করে দেখুন।
                        </Text>
                        <TouchableOpacity onPress={handleDownload} style={styles.retryDownloadBtn}>
                            <Ionicons name="download-outline" size={18} color="#fff" />
                            <Text style={styles.retryDownloadText}>ডাউনলোড করুন</Text>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <WebView
                        source={{ uri: finalUri }}
                        style={styles.webview}
                        startInLoadingState={true}
                        onLoadStart={() => setWebviewLoading(true)}
                        onLoadEnd={() => setWebviewLoading(false)}
                        onError={() => { setWebviewError(true); setWebviewLoading(false); }}
                        renderLoading={() => (
                            <View style={[styles.loader, isDark && styles.loaderDark]}>
                                <ActivityIndicator size="large" color="#0D9488" />
                                <Text style={[styles.loadingText, isDark && { color: '#94A3B8' }]}>
                                    টিকেট লোড হচ্ছে...
                                </Text>
                            </View>
                        )}
                        scalesPageToFit={true}
                        allowsFullscreenVideo={true}
                        originWhitelist={['*']}
                        incognito={true}
                    />
                )}
            </View>
        </Modal>
    );
};

/** Inline viewer — used inside PdfViewerScreen (existing navigation route) */
const PdfViewer: React.FC<PdfViewerProps> = ({ uri }) => {
    const { isDark } = useTheme();

    const finalUri = React.useMemo(() => {
        if (!uri) return '';
        if (uri.includes('docs.google.com') || uri.startsWith('file://') || uri.startsWith('data:')) return uri;
        if (Platform.OS === 'android') return `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(uri)}`;
        return uri;
    }, [uri]);

    return (
        <View style={[styles.container, isDark && styles.containerDark]}>
            <WebView
                source={{ uri: finalUri }}
                style={styles.webview}
                startInLoadingState={true}
                renderLoading={() => (
                    <View style={[styles.loader, isDark && styles.loaderDark]}>
                        <ActivityIndicator size="large" color="#0D9488" />
                        <Text style={[styles.loadingText, isDark && { color: '#94A3B8' }]}>
                            Opening PDF...
                        </Text>
                    </View>
                )}
                scalesPageToFit={true}
                allowsFullscreenVideo={true}
                originWhitelist={['*']}
                incognito={true}
            />
        </View>
    );
};

const styles = StyleSheet.create({
    // ── Modal ──────────────────────────────────────────────
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#0D9488',
        paddingHorizontal: 12,
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.15)',
        gap: 8,
    },
    modalTitle: {
        flex: 1,
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
        textAlign: 'center',
    },
    headerBtn: {
        padding: 6,
        borderRadius: 8,
    },
    downloadBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.18)',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 8,
        gap: 4,
    },
    downloadBtnText: {
        color: '#fff',
        fontSize: 13,
        fontWeight: '600',
    },
    webviewContainer: {
        flex: 1,
        backgroundColor: '#f8fafc',
    },
    errorContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        gap: 12,
        padding: 32,
    },
    errorText: {
        color: '#64748B',
        fontSize: 15,
        textAlign: 'center',
        lineHeight: 22,
    },
    retryDownloadBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#0D9488',
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderRadius: 10,
        gap: 6,
        marginTop: 8,
    },
    retryDownloadText: {
        color: '#fff',
        fontWeight: '600',
        fontSize: 14,
    },
    // ── Inline ──────────────────────────────────────────────
    container: {
        flex: 1,
        backgroundColor: '#FFFFFF',
    },
    containerDark: {
        backgroundColor: '#0f172a',
    },
    webview: {
        flex: 1,
        backgroundColor: 'transparent',
    },
    loader: {
        position: 'absolute',
        top: 0, left: 0, right: 0, bottom: 0,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.9)',
        zIndex: 1,
    },
    loaderDark: {
        backgroundColor: 'rgba(15, 23, 42, 0.9)',
    },
    loadingText: {
        marginTop: 10,
        fontSize: 14,
        color: '#6B7280',
    },
});

export default PdfViewer;
