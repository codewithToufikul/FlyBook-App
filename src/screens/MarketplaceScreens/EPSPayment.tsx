import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ActivityIndicator,
    Alert,
    StatusBar,
    SafeAreaView,
    BackHandler,
} from 'react-native';
import { WebView } from 'react-native-webview';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { useTheme } from '../../contexts/ThemeContext';
import { useCart } from '../../contexts/CartContext';
import { post } from '../../services/api';
import Toast from 'react-native-toast-message';

const EPSPayment = ({ route, navigation }: any) => {
    const {
        redirectUrl,
        merchantTransactionId = '',
        amountToPay,
        paymentType = 'ADVANCE_DELIVERY',
    } = route.params || {};

    const insets = useSafeAreaInsets();
    const queryClient = useQueryClient();
    const { isDark } = useTheme();
    const { clearCart } = useCart();
    const webViewRef = useRef<WebView>(null);

    const [_loading, setLoading] = useState(true);
    const [paymentFinished, setPaymentFinished] = useState(false);
    const [finalizing, setFinalizing] = useState(false);
    const [paymentReceipt, setPaymentReceipt] = useState<any>(null);

    const handleCancel = useCallback(() => {
        if (paymentFinished) {
            navigation.navigate('MarketplaceHome');
            return;
        }

        Alert.alert(
            'Cancel Payment?',
            'Your payment is not complete yet. Are you sure you want to cancel?',
            [
                { text: 'No, Continue', style: 'cancel' },
                {
                    text: 'Yes, Cancel',
                    style: 'destructive',
                    onPress: () => {
                        Toast.show({
                            type: 'info',
                            text1: 'Payment Cancelled',
                            text2: 'You can retry checkout anytime',
                        });
                        navigation.goBack();
                    },
                },
            ]
        );
    }, [navigation, paymentFinished]);

    // Handle Hardware Back Button
    useEffect(() => {
        const backAction = () => {
            handleCancel();
            return true;
        };
        const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
        return () => backHandler.remove();
    }, [handleCancel]);

    const finalizeOrder = async (txnId: string) => {
        try {
            setFinalizing(true);
            const res = await post<any>('/api/payment/eps/complete-from-client', {
                merchantTransactionId: txnId || merchantTransactionId,
            });
            if (res?.success) {
                setPaymentReceipt({
                    orderId: res.orderId,
                    ...(res.paymentDetails || {}),
                    merchantTransactionId: res.paymentDetails?.merchantTransactionId || txnId || merchantTransactionId,
                    amountToPay: res.paymentDetails?.amountToPay ?? amountToPay,
                    paymentType: res.paymentDetails?.paymentType || paymentType,
                });
            }
            queryClient.invalidateQueries({ queryKey: ['user-orders'] });
            queryClient.invalidateQueries({ queryKey: ['user-pending-orders'] });
            queryClient.invalidateQueries({ queryKey: ['market-products'] });
            queryClient.invalidateQueries({ queryKey: ['market-product'] });
        } catch (e) {
            console.log('Error completing order via client endpoint:', e);
        } finally {
            setFinalizing(false);
        }
    };

    const handlePaymentSuccess = async (_orderId?: string) => {
        if (paymentFinished) return;
        setPaymentFinished(true);
        clearCart();

        // Ensure order is saved & verified in local database
        await finalizeOrder(merchantTransactionId);

        Toast.show({
            type: 'success',
            text1: paymentType === 'ADVANCE_DELIVERY' ? 'Advance Delivery Fee Paid!' : 'Payment Completed!',
            text2: paymentType === 'ADVANCE_DELIVERY'
                ? 'Your order has been confirmed with advance delivery'
                : 'Your order has been placed successfully',
            visibilityTime: 4000,
        });
    };

    const handlePaymentFailure = (message?: string) => {
        if (paymentFinished) return;
        Toast.show({
            type: 'error',
            text1: 'Payment Unsuccessful',
            text2: message || 'Transaction could not be completed',
        });
        navigation.goBack();
    };

    const checkCallbackUrl = (input: any) => {
        const targetUrl = typeof input === 'string' ? input : input?.url;
        if (!targetUrl || typeof targetUrl !== 'string') return true;

        if (
            targetUrl.includes('/api/payment/eps/callback') ||
            targetUrl.includes('flybook.com.bd') ||
            targetUrl.startsWith('flybook://')
        ) {
            if (targetUrl.includes('cancelled=true')) {
                handlePaymentFailure('Payment cancelled');
                return false;
            } else if (targetUrl.includes('failed=true')) {
                handlePaymentFailure('Payment failed by gateway');
                return false;
            } else if (
                targetUrl.includes('merchantTransactionId=') ||
                targetUrl.includes('status=success') ||
                targetUrl.includes('/callback')
            ) {
                handlePaymentSuccess();
                return false;
            }
        }
        return true;
    };

    const onMessage = (event: any) => {
        try {
            const data = JSON.parse(event.nativeEvent.data);
            if (data.event === 'PAYMENT_SUCCESS' || data.isSuccess) {
                handlePaymentSuccess(data.orderId);
            } else if (data.event === 'PAYMENT_FAILED' || data.event === 'PAYMENT_CANCELLED') {
                handlePaymentFailure(data.message || 'Payment was cancelled or failed');
            }
        } catch (e) {
            console.log('WebView onMessage parse error:', e);
        }
    };

    const onNavigationStateChange = (navState: any) => {
        const { url } = navState;
        if (!url) return;
        checkCallbackUrl(url);
    };

    return (
        <SafeAreaView style={[styles.container, isDark && styles.containerDark]}>
            <StatusBar
                barStyle={isDark ? 'light-content' : 'dark-content'}
                backgroundColor={isDark ? '#0f172a' : '#FFFFFF'}
            />

            {/* Custom Safe Header */}
            <View style={[styles.header, isDark && styles.headerDark, { paddingTop: Math.max(insets.top, 8) }]}>
                <TouchableOpacity
                    style={[styles.closeBtn, isDark && styles.closeBtnDark]}
                    onPress={handleCancel}
                    activeOpacity={0.7}
                >
                    <Ionicons name="close" size={20} color={isDark ? '#F8FAFC' : '#1E293B'} />
                </TouchableOpacity>

                <View style={styles.headerInfo}>
                    <View style={styles.titleRow}>
                        <Ionicons name="lock-closed" size={14} color="#0D9488" style={{ marginRight: 4 }} />
                        <Text style={[styles.headerTitle, isDark && styles.textLight]}>
                            EPS Payment Gateway
                        </Text>
                    </View>
                    <Text style={styles.headerSub}>
                        {paymentType === 'ADVANCE_DELIVERY' ? 'Advance Delivery: ' : 'Payable: '}
                        <Text style={{ color: '#0D9488', fontWeight: '800' }}>৳{amountToPay}</Text>
                        {merchantTransactionId ? ` (${merchantTransactionId.slice(-6)})` : ''}
                    </Text>
                </View>

                <View style={styles.badgeBox}>
                    <Text style={styles.badgeText}>SECURE</Text>
                </View>
            </View>

            {/* WebView or Payment Receipt */}
            <View style={styles.webViewWrapper}>
                {paymentFinished ? (
                    <View style={[styles.receiptContainer, isDark && styles.containerDark]}>
                        {finalizing ? (
                            <View style={styles.receiptCenter}>
                                <ActivityIndicator size="large" color="#0D9488" />
                                <Text style={[styles.loadingText, isDark && styles.textLight]}>
                                    Confirming your order...
                                </Text>
                            </View>
                        ) : (
                            <View style={[styles.receiptCard, isDark && { backgroundColor: '#1e293b', borderColor: '#334155' }]}>
                                <View style={styles.receiptIconCircle}>
                                    <Ionicons name="checkmark-circle" size={56} color="#10B981" />
                                </View>
                                <Text style={[styles.receiptTitle, isDark && styles.textLight]}>
                                    Payment Confirmed!
                                </Text>
                                <Text style={styles.receiptSubtitle}>
                                    Your order has been placed and confirmed.
                                </Text>

                                <View style={[styles.receiptBox, isDark && { backgroundColor: '#0f172a', borderColor: '#334155' }]}>
                                    {paymentReceipt?.orderId ? (
                                        <View style={styles.receiptRow}>
                                            <Text style={styles.receiptLabel}>Order ID</Text>
                                            <Text style={[styles.receiptVal, isDark && styles.textLight]}>
                                                #{String(paymentReceipt.orderId).slice(-8).toUpperCase()}
                                            </Text>
                                        </View>
                                    ) : null}
                                    <View style={styles.receiptRow}>
                                        <Text style={styles.receiptLabel}>Transaction ID</Text>
                                        <Text style={[styles.receiptVal, isDark && styles.textLight]}>
                                            {paymentReceipt?.merchantTransactionId || merchantTransactionId}
                                        </Text>
                                    </View>
                                    {paymentReceipt?.epsTransactionId ? (
                                        <View style={styles.receiptRow}>
                                            <Text style={styles.receiptLabel}>EPS Ref ID</Text>
                                            <Text style={[styles.receiptVal, isDark && styles.textLight]}>
                                                {paymentReceipt.epsTransactionId}
                                            </Text>
                                        </View>
                                    ) : null}
                                    <View style={styles.receiptRow}>
                                        <Text style={styles.receiptLabel}>Payment Type</Text>
                                        <Text style={[styles.receiptVal, isDark && styles.textLight]}>
                                            {(paymentReceipt?.paymentType || paymentType) === 'ADVANCE_DELIVERY'
                                                ? 'Advance Delivery (EPS)'
                                                : 'Full Online Payment (EPS)'}
                                        </Text>
                                    </View>
                                    <View style={styles.receiptRow}>
                                        <Text style={styles.receiptLabel}>Paid Now</Text>
                                        <Text style={[styles.receiptVal, { color: '#10B981', fontWeight: '800' }]}>
                                            ৳{Number(paymentReceipt?.amountToPay ?? amountToPay ?? 0).toLocaleString()}
                                        </Text>
                                    </View>
                                    {Number(paymentReceipt?.dueAtDelivery || 0) > 0 && (
                                        <View style={styles.receiptRow}>
                                            <Text style={styles.receiptLabel}>Due on Delivery</Text>
                                            <Text style={[styles.receiptVal, { color: '#F59E0B', fontWeight: '800' }]}>
                                                ৳{Number(paymentReceipt.dueAtDelivery).toLocaleString()}
                                            </Text>
                                        </View>
                                    )}
                                    {Number(paymentReceipt?.totalAmount || 0) > 0 && (
                                        <View style={styles.receiptRow}>
                                            <Text style={styles.receiptLabel}>Order Total</Text>
                                            <Text style={[styles.receiptVal, isDark && styles.textLight]}>
                                                ৳{Number(paymentReceipt.totalAmount).toLocaleString()}
                                            </Text>
                                        </View>
                                    )}
                                </View>

                                <TouchableOpacity
                                    style={styles.receiptPrimaryBtn}
                                    onPress={() => navigation.replace('MarketUser', { initialTab: 'orders' })}
                                >
                                    <Text style={styles.receiptPrimaryBtnText}>View My Orders</Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={[styles.receiptSecondaryBtn, isDark && { borderColor: '#334155' }]}
                                    onPress={() => navigation.navigate('MarketplaceHome')}
                                >
                                    <Text style={[styles.receiptSecondaryBtnText, isDark && { color: '#CBD5E1' }]}>
                                        Continue Shopping
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        )}
                    </View>
                ) : (
                <WebView
                    ref={webViewRef}
                    source={{ uri: redirectUrl }}
                    style={styles.webView}
                    javaScriptEnabled={true}
                    domStorageEnabled={true}
                    startInLoadingState={true}
                    scalesPageToFit={true}
                    onMessage={onMessage}
                    onNavigationStateChange={onNavigationStateChange}
                    onShouldStartLoadWithRequest={checkCallbackUrl}
                    onLoadStart={() => setLoading(true)}
                    onLoadEnd={() => setLoading(false)}
                    renderLoading={() => (
                        <View style={[styles.loadingOverlay, isDark && styles.loadingOverlayDark]}>
                            <ActivityIndicator size="large" color="#0D9488" />
                            <Text style={[styles.loadingText, isDark && styles.textLight]}>
                                Connecting to EPS Payment Gateway...
                            </Text>
                            <Text style={styles.loadingSubText}>
                                bKash, Nagad, Rocket, Cards & Internet Banking
                            </Text>
                        </View>
                    )}
                />
                )}
            </View>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#FFFFFF',
    },
    containerDark: {
        backgroundColor: '#0f172a',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#F1F5F9',
        backgroundColor: '#FFFFFF',
        gap: 12,
    },
    headerDark: {
        backgroundColor: '#0f172a',
        borderBottomColor: '#1e293b',
    },
    closeBtn: {
        width: 38,
        height: 38,
        borderRadius: 12,
        backgroundColor: '#F1F5F9',
        alignItems: 'center',
        justifyContent: 'center',
    },
    closeBtnDark: {
        backgroundColor: '#1e293b',
    },
    headerInfo: {
        flex: 1,
    },
    titleRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    headerTitle: {
        fontSize: 15,
        fontWeight: '800',
        color: '#1E293B',
        letterSpacing: -0.2,
    },
    headerSub: {
        fontSize: 12,
        color: '#64748B',
        marginTop: 2,
    },
    textLight: {
        color: '#F8FAFC',
    },
    badgeBox: {
        backgroundColor: '#F0FDFA',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#CCFBF1',
    },
    badgeText: {
        fontSize: 10,
        fontWeight: '900',
        color: '#0D9488',
        letterSpacing: 0.5,
    },
    webViewWrapper: {
        flex: 1,
        position: 'relative',
    },
    webView: {
        flex: 1,
    },
    loadingOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: '#FFFFFF',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
    },
    loadingOverlayDark: {
        backgroundColor: '#0f172a',
    },
    loadingText: {
        marginTop: 16,
        fontSize: 15,
        fontWeight: '700',
        color: '#1E293B',
    },
    loadingSubText: {
        marginTop: 6,
        fontSize: 12,
        color: '#64748B',
    },
    receiptContainer: {
        flex: 1,
        justifyContent: 'center',
        padding: 20,
        backgroundColor: '#F8FAFC',
    },
    receiptCenter: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    receiptCard: {
        backgroundColor: '#FFFFFF',
        borderRadius: 24,
        padding: 24,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        alignItems: 'center',
    },
    receiptIconCircle: {
        marginBottom: 12,
    },
    receiptTitle: {
        fontSize: 22,
        fontWeight: '900',
        color: '#1E293B',
    },
    receiptSubtitle: {
        fontSize: 13,
        color: '#64748B',
        marginTop: 4,
        marginBottom: 20,
        textAlign: 'center',
    },
    receiptBox: {
        width: '100%',
        backgroundColor: '#F8FAFC',
        borderRadius: 16,
        padding: 16,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        gap: 10,
        marginBottom: 20,
    },
    receiptRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 8,
    },
    receiptLabel: {
        fontSize: 13,
        color: '#64748B',
        fontWeight: '600',
    },
    receiptVal: {
        fontSize: 13,
        color: '#1E293B',
        fontWeight: '700',
        flexShrink: 1,
        textAlign: 'right',
    },
    receiptPrimaryBtn: {
        width: '100%',
        backgroundColor: '#0D9488',
        paddingVertical: 15,
        borderRadius: 14,
        alignItems: 'center',
        marginBottom: 10,
    },
    receiptPrimaryBtnText: {
        color: '#FFFFFF',
        fontSize: 15,
        fontWeight: '800',
    },
    receiptSecondaryBtn: {
        width: '100%',
        paddingVertical: 14,
        borderRadius: 14,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    receiptSecondaryBtnText: {
        color: '#475569',
        fontSize: 14,
        fontWeight: '700',
    },
});

export default EPSPayment;
