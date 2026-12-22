import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    TextInput,
    ActivityIndicator,
    StatusBar,
    Modal,
    FlatList,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useQueryClient } from '@tanstack/react-query';
import { useCart } from '../../contexts/CartContext';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { get, post } from '../../services/api';
import { BD_DISTRICTS, getDeliveryChargeByDistrict } from '../../constants/bdDistricts';
import CustomHeader from '../../components/common/CustomHeader';
import Toast from 'react-native-toast-message';
import LinearGradient from 'react-native-linear-gradient';

const COIN_TO_TAKA_RATE = 1;

interface Address {
    _id: string;
    type: string;
    district?: string;
    fullAddress: string;
    phone: string;
    isDefault: boolean;
}

const Checkout = () => {
    const navigation = useNavigation<any>();
    const queryClient = useQueryClient();
    const { cartItems, cartTotal, clearCart } = useCart();
    const { user, refreshUser } = useAuth();
    const { isDark } = useTheme();

    const [addresses, setAddresses] = useState<Address[]>([]);
    const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
    const [shippingInfo, setShippingInfo] = useState({
        fullName: user?.name || '',
        email: user?.email || '',
        phone: user?.phone || '',
        district: '',
        street: '',
        city: '',
        postalCode: '',
        country: 'Bangladesh',
    });

    const [isDistrictModalVisible, setIsDistrictModalVisible] = useState(false);
    const [districtSearch, setDistrictSearch] = useState('');

    const [isLoading, setIsLoading] = useState(false);
    const [isPlacingOrder, setIsPlacingOrder] = useState(false);
    const [coinsUsed, setCoinsUsed] = useState(0);
    const [paymentMethod, setPaymentMethod] = useState<'COD' | 'ADVANCE_DELIVERY' | 'FULL_ONLINE'>('COD');

    const fetchAddresses = useCallback(async () => {
        if (!user?._id) return;
        try {
            setIsLoading(true);
            const res = await get<any>(`/addresses/${user._id}`);
            if (res.success) {
                setAddresses(res.addresses);
                const defaultAddr = res.addresses.find((a: any) => a.isDefault) || res.addresses[0];
                if (defaultAddr) {
                    setSelectedAddressId(defaultAddr._id);
                    const addrDistrict = defaultAddr.district || '';
                    setShippingInfo(prev => ({
                        ...prev,
                        phone: defaultAddr.phone,
                        street: defaultAddr.fullAddress,
                        district: addrDistrict,
                        city: addrDistrict,
                    }));
                }
            }
        } catch (error) {
            console.error('Fetch addresses error:', error);
        } finally {
            setIsLoading(false);
        }
    }, [user?._id]);

    useEffect(() => {
        if (user?._id) {
            fetchAddresses();
            refreshUser();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?._id]);

    // Enforce Rule: If coins are used, COD is not allowed, switch to advance delivery
    useEffect(() => {
        if (coinsUsed > 0) {
            if (paymentMethod === 'COD') {
                setPaymentMethod('ADVANCE_DELIVERY');
            }
        } else {
            if (paymentMethod === 'ADVANCE_DELIVERY') {
                setPaymentMethod('COD');
            }
        }
    }, [coinsUsed, paymentMethod]);

    const calculations = useMemo(() => {
        const subtotal = cartTotal;
        const deliveryRate = getDeliveryChargeByDistrict(shippingInfo.district);
        const deliveryCharges = deliveryRate;
        const total = subtotal + deliveryCharges;

        const maxCoinsAllowed = cartItems.reduce((acc, item) => {
            const percentage = item.coinUsagePercentage || 30;
            const itemMaxTaka = (item.price * item.quantity) * (percentage / 100);
            return acc + (itemMaxTaka * COIN_TO_TAKA_RATE);
        }, 0);

        const userCoins = user?.flyWallet || 0;
        const maxUsable = Math.min(userCoins, maxCoinsAllowed);

        return {
            subtotal,
            deliveryRate,
            deliveryCharges,
            total,
            maxCoinsAllowed: Math.floor(maxCoinsAllowed),
            maxUsable: Math.floor(maxUsable / 100) * 100 // Server requires multiples of 100
        };
    }, [cartItems, cartTotal, user?.flyWallet, shippingInfo.district]);

    const filteredDistricts = useMemo(() => {
        const q = districtSearch.trim().toLowerCase();
        if (!q) return BD_DISTRICTS;
        return BD_DISTRICTS.filter(d => d.toLowerCase().includes(q));
    }, [districtSearch]);

    const handlePlaceOrder = async () => {
        if (!selectedAddressId && (!shippingInfo.street || !shippingInfo.phone)) {
            Toast.show({ type: 'error', text1: 'Required', text2: 'Please provide shipping details' });
            return;
        }
        if (!shippingInfo.district) {
            Toast.show({ type: 'error', text1: 'District Required', text2: 'Please select your District (জেলা) for delivery calculation' });
            setIsDistrictModalVisible(true);
            return;
        }

        try {
            setIsPlacingOrder(true);

            const orderData = {
                items: cartItems.map(item => ({
                    ...item,
                    productId: item._id, // Server expects productId for stock updates
                    itemOrderStatus: 'pending'
                })),
                shippingInfo: {
                    ...shippingInfo,
                    city: shippingInfo.district,
                },
                subtotal: calculations.subtotal,
                deliveryCharges: calculations.deliveryCharges,
                totalAmount: calculations.total,
                totalProducts: cartItems.length,
                deliveryChargePerProduct: calculations.deliveryRate,
                orderSource: 'cart',
                coinsUsed: coinsUsed,
                paymentMethod: paymentMethod === 'COD' ? 'COD' : paymentMethod,
            };

            // CASE 1: Standard Cash on Delivery (only allowed if NO coins are used)
            if (paymentMethod === 'COD') {
                if (coinsUsed > 0) {
                    Toast.show({
                        type: 'error',
                        text1: 'Advance Payment Required',
                        text2: 'When using coins, delivery charge must be paid online via EPS.',
                    });
                    setPaymentMethod('ADVANCE_DELIVERY');
                    return;
                }

                const res = await post<any>('/orders/create', orderData);
                if (res.success) {
                    clearCart();
                    queryClient.invalidateQueries({ queryKey: ['user-orders'] });
                    queryClient.invalidateQueries({ queryKey: ['user-pending-orders'] });
                    queryClient.invalidateQueries({ queryKey: ['market-products'] });
                    queryClient.invalidateQueries({ queryKey: ['market-product'] });
                    Toast.show({ type: 'success', text1: 'Order Placed!', text2: 'Your order has been received' });
                    navigation.navigate('MarketUser', { initialTab: 'orders' });
                } else {
                    throw new Error(res.message || 'Could not place order');
                }
            } else {
                // CASE 2: EPS Online Payment (Advance Delivery Fee OR Full Online Payment)
                const res = await post<any>('/api/payment/eps/initiate', {
                    orderData,
                    paymentType: paymentMethod, // 'ADVANCE_DELIVERY' | 'FULL_ONLINE'
                });

                if (res.success && res.redirectUrl) {
                    navigation.navigate('EPSPayment', {
                        redirectUrl: res.redirectUrl,
                        merchantTransactionId: res.merchantTransactionId,
                        amountToPay: res.amountToPay,
                        paymentType: paymentMethod,
                    });
                } else {
                    throw new Error(res.message || 'Could not initiate EPS payment gateway');
                }
            }
        } catch (error: any) {
            console.error('Order creation error details:', error);
            const errorMsg = error.data?.error || error.data?.message || error.message || 'Could not process order';
            Toast.show({ type: 'error', text1: 'Order Failed', text2: errorMsg });
        } finally {
            setIsPlacingOrder(false);
        }
    };

    if (isLoading) {
        return (
            <View style={[styles.loadingContainer, isDark && styles.containerDark]}>
                <ActivityIndicator size="large" color="#0D9488" />
            </View>
        );
    }

    return (
        <View style={[styles.container, isDark && styles.containerDark]}>
            <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />
            <CustomHeader title="Checkout" />

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>

                {/* 1. Shipping Address Section */}
                <View style={[styles.section, isDark && styles.sectionDark]}>
                    <View style={styles.sectionHeader}>
                        <View style={[styles.sectionIconCircle, isDark && styles.sectionIconCircleDark]}>
                            <Ionicons name="location" size={18} color="#0D9488" />
                        </View>
                        <Text style={[styles.sectionTitle, isDark && styles.textLight]}>Shipping Address</Text>
                    </View>

                    {addresses.length > 0 ? (
                        addresses.map((addr) => (
                            <TouchableOpacity
                                key={addr._id}
                                style={[
                                    styles.addressCard,
                                    isDark && styles.addressCardDark,
                                    selectedAddressId === addr._id && (isDark ? styles.addressSelectedDark : styles.addressSelected)
                                ]}
                                onPress={() => {
                                    setSelectedAddressId(addr._id);
                                    const addrDistrict = addr.district || '';
                                    setShippingInfo(prev => ({
                                        ...prev,
                                        phone: addr.phone,
                                        street: addr.fullAddress,
                                        district: addrDistrict,
                                        city: addrDistrict,
                                    }));
                                }}
                                activeOpacity={0.7}
                            >
                                <View style={styles.addressInfo}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                                        <View style={[styles.addressBadge, isDark && styles.addressBadgeDark, { marginBottom: 0 }]}>
                                            <Text style={[styles.addressBadgeText, isDark && { color: '#94A3B8' }]}>{addr.type}</Text>
                                        </View>
                                        {addr.district ? (
                                            <View style={[styles.addressBadge, { backgroundColor: isDark ? '#134E4A' : '#CCFBF1', marginBottom: 0 }]}>
                                                <Text style={[styles.addressBadgeText, { color: isDark ? '#2DD4BF' : '#0F766E' }]}>📍 {addr.district}</Text>
                                            </View>
                                        ) : null}
                                    </View>
                                    <Text style={[styles.addressText, isDark && styles.textLight]} numberOfLines={2}>{addr.fullAddress}</Text>
                                    <View style={styles.phoneRow}>
                                        <Ionicons name="call-outline" size={12} color="#94A3B8" />
                                        <Text style={[styles.addressPhone, isDark && { color: '#94A3B8' }]}>{addr.phone}</Text>
                                    </View>
                                </View>
                                {selectedAddressId === addr._id ? (
                                    <Ionicons name="checkmark-circle" size={26} color="#0D9488" />
                                ) : (
                                    <View style={[styles.unselectedCircle, isDark && { borderColor: '#334155' }]} />
                                )}
                            </TouchableOpacity>
                        ))
                    ) : (
                        <View style={styles.manualAddressForm}>
                            <View style={[styles.inputWrapper, isDark && styles.inputDark]}>
                                <Ionicons name="call-outline" size={18} color="#94A3B8" style={styles.inputIcon} />
                                <TextInput
                                    style={[styles.input, isDark && styles.textLight]}
                                    placeholder="Phone Number"
                                    placeholderTextColor={isDark ? "#64748B" : "#94A3B8"}
                                    value={shippingInfo.phone}
                                    onChangeText={(text) => setShippingInfo({ ...shippingInfo, phone: text })}
                                />
                            </View>
                            <View style={[styles.inputWrapper, isDark && styles.inputDark, { alignItems: 'flex-start', paddingTop: 12 }]}>
                                <Ionicons name="map-outline" size={18} color="#94A3B8" style={[styles.inputIcon, { marginTop: 2 }]} />
                                <TextInput
                                    style={[styles.input, isDark && styles.textLight, { height: 100, textAlignVertical: 'top' }]}
                                    placeholder="Complete Delivery Address (House, Street, Area...)"
                                    placeholderTextColor={isDark ? "#64748B" : "#94A3B8"}
                                    multiline
                                    value={shippingInfo.street}
                                    onChangeText={(text) => setShippingInfo({ ...shippingInfo, street: text })}
                                />
                            </View>
                        </View>
                    )}

                    {/* District (জেলা) Selector — always visible so user sees & controls delivery rate */}
                    <TouchableOpacity
                        style={[
                            styles.inputWrapper,
                            isDark && styles.inputDark,
                            { marginTop: 12, justifyContent: 'space-between', paddingVertical: 14 },
                        ]}
                        onPress={() => setIsDistrictModalVisible(true)}
                        activeOpacity={0.7}
                    >
                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                            <Ionicons name="business-outline" size={18} color="#0D9488" style={styles.inputIcon} />
                            <View>
                                <Text style={{ fontSize: 11, color: '#64748B', fontWeight: '600' }}>District (জেলা) *</Text>
                                <Text style={[styles.input, isDark && styles.textLight, { paddingVertical: 0, marginTop: 2, fontWeight: '700' }]}>
                                    {shippingInfo.district || 'Select District (Dhaka: ৳70, Outside: ৳120)'}
                                </Text>
                            </View>
                        </View>
                        <Ionicons name="chevron-down" size={18} color="#64748B" />
                    </TouchableOpacity>
                </View>

                {/* 2. Point Payment Section */}
                <View style={[styles.section, isDark && styles.sectionDark]}>
                    <View style={styles.sectionHeader}>
                        <View style={[styles.sectionIconCircle, isDark && { backgroundColor: '#134E4A' }]}>
                            <Ionicons name="gift" size={18} color="#F59E0B" />
                        </View>
                        <View>
                            <Text style={[styles.sectionTitle, isDark && styles.textLight]}>FlyBook Points</Text>
                            <Text style={styles.sectionSubTitle}>Use points to save on your order</Text>
                        </View>
                    </View>

                    <View
                        style={[
                            styles.coinBalanceRow,
                            { backgroundColor: isDark ? '#1e293b' : '#F1F5F9' }
                        ]}
                    >
                        <View style={styles.balanceItem}>
                            <Text style={styles.balanceLabel}>Your Balance</Text>
                            <Text style={[styles.balanceValue, { color: '#0D9488' }]}>🪙 {(user?.flyWallet || 0).toFixed(2)}</Text>
                        </View>
                        <View style={styles.balanceItem}>
                            <Text style={styles.balanceLabel}>Usable Points</Text>
                            <Text style={[styles.balanceValue, { color: '#F59E0B' }]}>🪙 {calculations.maxUsable.toFixed(2)}</Text>
                        </View>
                    </View>

                    {calculations.maxUsable > 0 && (
                        <View style={styles.coinInputWrapper}>
                            <View style={[styles.coinInputContainer, isDark && styles.inputDark]}>
                                <Text style={styles.coinCurrencyPrefix}>🪙</Text>
                                <TextInput
                                    style={[styles.coinInput, isDark && styles.textLight]}
                                    placeholder="Amount"
                                    keyboardType="numeric"
                                    value={coinsUsed.toString()}
                                    onChangeText={(text) => {
                                        const val = parseInt(text) || 0;
                                        setCoinsUsed(Math.min(val, calculations.maxUsable));
                                    }}
                                />
                                <TouchableOpacity
                                    style={styles.maxBtn}
                                    onPress={() => setCoinsUsed(calculations.maxUsable)}
                                >
                                    <Text style={styles.maxBtnText}>MAX</Text>
                                </TouchableOpacity>
                            </View>
                            <Text style={styles.coinHint}>* 100 Points = ৳100.0 (Min usage: 100)</Text>
                        </View>
                    )}
                </View>

                {/* 3. Order Summary */}
                <View style={[styles.section, isDark && styles.sectionDark]}>
                    <View style={styles.sectionHeader}>
                        <View style={[styles.sectionIconCircle, isDark && { backgroundColor: '#134E4A' }]}>
                            <Ionicons name="receipt" size={18} color="#6366F1" />
                        </View>
                        <Text style={[styles.sectionTitle, isDark && styles.textLight]}>Bill Details</Text>
                    </View>

                    <View style={[styles.billCard, isDark && styles.billCardDark]}>
                        <View style={styles.summaryRow}>
                            <Text style={styles.summaryLabel}>Items Total</Text>
                            <Text style={[styles.summaryValue, isDark && styles.textLight]}>৳{calculations.subtotal.toLocaleString()}</Text>
                        </View>
                        <View style={styles.summaryRow}>
                            <Text style={styles.summaryLabel}>
                                Delivery Fee {shippingInfo.district ? `(${shippingInfo.district.toLowerCase() === 'dhaka' ? 'Inside Dhaka' : 'Outside Dhaka'})` : ''}
                            </Text>
                            <Text style={[styles.summaryValue, isDark && styles.textLight]}>৳{calculations.deliveryCharges.toLocaleString()}</Text>
                        </View>
                        {coinsUsed > 0 && (
                            <View style={styles.summaryRow}>
                                <Text style={[styles.summaryLabel, { color: '#0D9488', fontWeight: '700' }]}>Points Applied</Text>
                                <Text style={[styles.summaryValue, { color: '#0D9488', fontWeight: '800' }]}>-৳{(coinsUsed / COIN_TO_TAKA_RATE).toLocaleString()}</Text>
                            </View>
                        )}
                        <View style={[styles.divider, isDark && styles.dividerDark]} />
                        <View style={styles.summaryRow}>
                            <Text style={[styles.summaryLabel, styles.totalLabel, isDark && styles.textLight]}>Grand Total</Text>
                            <Text style={[styles.summaryValue, styles.totalValue]}>৳{(calculations.total - (coinsUsed / COIN_TO_TAKA_RATE)).toLocaleString()}</Text>
                        </View>
                    </View>
                </View>

                {/* 4. Payment Method */}
                <View style={[styles.section, isDark && styles.sectionDark]}>
                    <View style={styles.sectionHeader}>
                        <View style={[styles.sectionIconCircle, isDark && styles.sectionIconCircleDark]}>
                            <Ionicons name="card" size={18} color="#0D9488" />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={[styles.sectionTitle, isDark && styles.textLight]}>Payment Method</Text>
                            <Text style={styles.sectionSubTitle}>
                                {coinsUsed > 0 ? 'Advance delivery fee required with points' : 'Choose how you want to pay'}
                            </Text>
                        </View>
                    </View>

                    {/* Notice Banner when Coins are Used */}
                    {coinsUsed > 0 && (
                        <View style={[styles.coinPolicyBanner, isDark && styles.coinPolicyBannerDark]}>
                            <Ionicons name="shield-checkmark" size={20} color="#0D9488" style={{ marginTop: 2 }} />
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.coinPolicyTitle, isDark && { color: '#2DD4BF' }]}>
                                    অগ্রিম ডেলিভারি চার্জ প্রযোজ্য
                                </Text>
                                <Text style={[styles.coinPolicyText, isDark && { color: '#94A3B8' }]}>
                                    আপনি <Text style={{ fontWeight: '700' }}>{coinsUsed} কয়েন</Text> ব্যবহার করায় ডেলিভারি ফি (৳{calculations.deliveryCharges}) অনলাইন পেমেন্টের (EPS - বিকাশ/নগদ/কার্ড) মাধ্যমে অগ্রিম পরিশোধ করা বাধ্যতামূলক।
                                </Text>
                            </View>
                        </View>
                    )}

                    <View style={{ gap: 12 }}>
                        {/* If Coins are NOT Used, allow Cash on Delivery */}
                        {coinsUsed === 0 && (
                            <TouchableOpacity
                                style={[
                                    styles.paymentOptionCard,
                                    isDark && styles.paymentOptionCardDark,
                                    paymentMethod === 'COD' && styles.paymentOptionSelected,
                                    paymentMethod === 'COD' && isDark && styles.paymentOptionSelectedDark,
                                ]}
                                onPress={() => setPaymentMethod('COD')}
                                activeOpacity={0.8}
                            >
                                <LinearGradient
                                    colors={['#0D9488', '#0F766E']}
                                    style={styles.paymentIconBox}
                                >
                                    <Ionicons name="cash" size={22} color="#FFF" />
                                </LinearGradient>
                                <View style={styles.paymentInfo}>
                                    <Text style={[styles.paymentName, isDark && styles.textLight]}>Cash on Delivery</Text>
                                    <Text style={styles.paymentDesc}>Pay full ৳{calculations.total.toLocaleString()} upon delivery</Text>
                                </View>
                                <View style={[styles.radioCircle, paymentMethod === 'COD' && styles.radioCircleActive]}>
                                    {paymentMethod === 'COD' && <View style={styles.radioDot} />}
                                </View>
                            </TouchableOpacity>
                        )}

                        {/* If Coins ARE Used, show Option 1: Advance Delivery via EPS + Rest on COD */}
                        {coinsUsed > 0 && (
                            <TouchableOpacity
                                style={[
                                    styles.paymentOptionCard,
                                    isDark && styles.paymentOptionCardDark,
                                    paymentMethod === 'ADVANCE_DELIVERY' && styles.paymentOptionSelected,
                                    paymentMethod === 'ADVANCE_DELIVERY' && isDark && styles.paymentOptionSelectedDark,
                                ]}
                                onPress={() => setPaymentMethod('ADVANCE_DELIVERY')}
                                activeOpacity={0.8}
                            >
                                <LinearGradient
                                    colors={['#0D9488', '#0F766E']}
                                    style={styles.paymentIconBox}
                                >
                                    <Ionicons name="card" size={22} color="#FFF" />
                                </LinearGradient>
                                <View style={styles.paymentInfo}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                        <Text style={[styles.paymentName, isDark && styles.textLight]}>
                                            Advance Delivery (EPS)
                                        </Text>
                                        <View style={styles.recommendedBadge}>
                                            <Text style={styles.recommendedBadgeText}>REQUIRED</Text>
                                        </View>
                                    </View>
                                    <Text style={styles.paymentDesc}>
                                        Pay delivery fee ৳{calculations.deliveryCharges} now via EPS (bKash/Nagad/Card).
                                        {Math.max(0, calculations.total - (coinsUsed / COIN_TO_TAKA_RATE) - calculations.deliveryCharges) > 0
                                            ? ` Due at delivery: ৳${(Math.max(0, calculations.total - (coinsUsed / COIN_TO_TAKA_RATE) - calculations.deliveryCharges)).toLocaleString()}`
                                            : ' No due on delivery.'}
                                    </Text>
                                </View>
                                <View style={[styles.radioCircle, paymentMethod === 'ADVANCE_DELIVERY' && styles.radioCircleActive]}>
                                    {paymentMethod === 'ADVANCE_DELIVERY' && <View style={styles.radioDot} />}
                                </View>
                            </TouchableOpacity>
                        )}

                        {/* Full Online Payment via EPS (Available in both cases) */}
                        <TouchableOpacity
                            style={[
                                styles.paymentOptionCard,
                                isDark && styles.paymentOptionCardDark,
                                paymentMethod === 'FULL_ONLINE' && styles.paymentOptionSelected,
                                paymentMethod === 'FULL_ONLINE' && isDark && styles.paymentOptionSelectedDark,
                            ]}
                            onPress={() => setPaymentMethod('FULL_ONLINE')}
                            activeOpacity={0.8}
                        >
                            <LinearGradient
                                colors={['#6366F1', '#4F46E5']}
                                style={styles.paymentIconBox}
                            >
                                <Ionicons name="globe-outline" size={22} color="#FFF" />
                            </LinearGradient>
                            <View style={styles.paymentInfo}>
                                <Text style={[styles.paymentName, isDark && styles.textLight]}>
                                    Full Online Payment (EPS)
                                </Text>
                                <Text style={styles.paymentDesc}>
                                    Pay entire remaining ৳{(calculations.total - (coinsUsed / COIN_TO_TAKA_RATE)).toLocaleString()} now (bKash, Nagad, Cards)
                                </Text>
                            </View>
                            <View style={[styles.radioCircle, paymentMethod === 'FULL_ONLINE' && styles.radioCircleActive]}>
                                {paymentMethod === 'FULL_ONLINE' && <View style={styles.radioDot} />}
                            </View>
                        </TouchableOpacity>
                    </View>
                </View>

                <View style={{ height: 40 }} />
            </ScrollView>

            <View style={[styles.footer, isDark && styles.footerDark]}>
                <TouchableOpacity
                    style={[styles.placeOrderBtn, isPlacingOrder && styles.disabledBtn]}
                    onPress={handlePlaceOrder}
                    disabled={isPlacingOrder}
                >
                    {isPlacingOrder ? (
                        <ActivityIndicator color="#FFF" />
                    ) : (
                        <Text style={styles.placeOrderText}>
                            {paymentMethod === 'ADVANCE_DELIVERY'
                                ? `Pay Delivery (৳${calculations.deliveryCharges}) & Confirm Order`
                                : paymentMethod === 'FULL_ONLINE'
                                ? `Pay Online (৳${(calculations.total - (coinsUsed / COIN_TO_TAKA_RATE)).toLocaleString()}) & Order`
                                : `Confirm Order (৳${calculations.total.toLocaleString()})`}
                        </Text>
                    )}
                </TouchableOpacity>
            </View>

            {/* District Picker Modal */}
            <Modal
                visible={isDistrictModalVisible}
                transparent
                animationType="slide"
                onRequestClose={() => setIsDistrictModalVisible(false)}
            >
                <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
                    <View style={[{ backgroundColor: '#FFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '75%', padding: 20 }, isDark && { backgroundColor: '#1e293b' }]}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                            <Text style={[{ fontSize: 18, fontWeight: '800', color: '#1E293B' }, isDark && styles.textLight]}>
                                Select District (জেলা)
                            </Text>
                            <TouchableOpacity onPress={() => setIsDistrictModalVisible(false)}>
                                <Ionicons name="close" size={24} color={isDark ? '#94A3B8' : '#475569'} />
                            </TouchableOpacity>
                        </View>
                        <View style={[styles.inputWrapper, isDark && styles.inputDark, { marginBottom: 12 }]}>
                            <Ionicons name="search" size={18} color="#94A3B8" style={styles.inputIcon} />
                            <TextInput
                                style={[styles.input, isDark && styles.textLight]}
                                placeholder="Search district..."
                                placeholderTextColor="#94A3B8"
                                value={districtSearch}
                                onChangeText={setDistrictSearch}
                            />
                        </View>
                        <FlatList
                            data={filteredDistricts}
                            keyExtractor={(item) => item}
                            renderItem={({ item }) => {
                                const isSelected = shippingInfo.district === item;
                                const fee = getDeliveryChargeByDistrict(item);
                                return (
                                    <TouchableOpacity
                                        style={{
                                            flexDirection: 'row',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            paddingVertical: 14,
                                            paddingHorizontal: 12,
                                            borderBottomWidth: 1,
                                            borderBottomColor: isDark ? '#334155' : '#F1F5F9',
                                            backgroundColor: isSelected ? (isDark ? '#134E4A' : '#F0FDFA') : 'transparent',
                                            borderRadius: 10,
                                        }}
                                        onPress={() => {
                                            setShippingInfo(prev => ({ ...prev, district: item, city: item }));
                                            setIsDistrictModalVisible(false);
                                            setDistrictSearch('');
                                        }}
                                    >
                                        <Text style={[{ fontSize: 15, fontWeight: isSelected ? '800' : '600', color: '#1E293B' }, isDark && styles.textLight]}>
                                            {item}
                                        </Text>
                                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0D9488' }}>
                                            ৳{fee} Delivery
                                        </Text>
                                    </TouchableOpacity>
                                );
                            }}
                        />
                    </View>
                </View>
            </Modal>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#F8FAFC' },
    containerDark: { backgroundColor: '#0f172a' },
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F8FAFC' },
    textLight: { color: '#F8FAFC' },

    scrollContent: { padding: 16, paddingBottom: 120 },

    section: {
        backgroundColor: '#FFFFFF',
        borderRadius: 24,
        padding: 20,
        marginBottom: 16,
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.05,
        shadowRadius: 15,
        borderWidth: 1,
        borderColor: '#F1F5F9',
    },
    sectionDark: { backgroundColor: '#1e293b', borderColor: '#334155' },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, gap: 12 },
    sectionIconCircle: { width: 36, height: 36, borderRadius: 12, backgroundColor: '#F0FDFA', justifyContent: 'center', alignItems: 'center' },
    sectionIconCircleDark: { backgroundColor: '#134E4A' },
    sectionTitle: { fontSize: 17, fontWeight: '800', color: '#1E293B', letterSpacing: -0.3 },
    sectionSubTitle: { fontSize: 12, color: '#64748B', fontWeight: '500', marginTop: 1 },

    addressCard: {
        padding: 16,
        borderRadius: 18,
        borderWidth: 1.5,
        borderColor: '#F1F5F9',
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
        backgroundColor: '#FCFDFF',
    },
    addressCardDark: { borderColor: '#334155', backgroundColor: '#0f172a' },
    addressSelected: { borderColor: '#0D9488', backgroundColor: '#F0FDFA' },
    addressSelectedDark: { borderColor: '#0D9488', backgroundColor: '#134E4A' },
    addressInfo: { flex: 1 },
    addressBadge: { alignSelf: 'flex-start', backgroundColor: '#E2E8F0', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, marginBottom: 8 },
    addressBadgeDark: { backgroundColor: '#334155' },
    addressBadgeText: { fontSize: 10, fontWeight: '800', color: '#475569', textTransform: 'uppercase' },
    addressText: { fontSize: 14, color: '#1E293B', lineHeight: 20, fontWeight: '600' },
    phoneRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
    addressPhone: { fontSize: 13, color: '#64748B', fontWeight: '500' },
    unselectedCircle: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#E2E8F0' },

    manualAddressForm: { gap: 12 },
    inputWrapper: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F8FAFC', borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 16 },
    inputIcon: { marginRight: 12 },
    input: { flex: 1, paddingVertical: 14, color: '#1E293B', fontSize: 15, fontWeight: '500' },
    inputDark: { backgroundColor: '#0f172a', borderColor: '#334155', color: '#F8FAFC' },

    coinBalanceRow: { flexDirection: 'row', gap: 12, marginBottom: 16, borderRadius: 18, padding: 16 },
    balanceItem: { flex: 1, alignItems: 'center' },
    balanceLabel: { fontSize: 11, color: '#64748B', textTransform: 'uppercase', marginBottom: 6, fontWeight: '800', letterSpacing: 0.5 },
    balanceValue: { fontSize: 18, fontWeight: '900' },

    coinInputWrapper: { gap: 12 },
    coinInputContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderRadius: 16, borderWidth: 1.5, borderColor: '#0D9488', paddingHorizontal: 16, height: 60 },
    coinCurrencyPrefix: { fontSize: 20, marginRight: 10 },
    coinInput: { flex: 1, fontSize: 20, fontWeight: '800', color: '#0D9488' },
    maxBtn: { backgroundColor: '#0D9488', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
    maxBtnText: { color: '#FFF', fontWeight: '900', fontSize: 12 },
    coinHint: { fontSize: 12, color: '#94A3B8', textAlign: 'center', fontWeight: '600', fontStyle: 'italic' },

    billCard: { backgroundColor: '#FCFDFF', borderRadius: 18, padding: 4 },
    billCardDark: { backgroundColor: '#0f172a' },
    summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14 },
    summaryLabel: { color: '#64748B', fontSize: 15, fontWeight: '600' },
    summaryValue: { fontWeight: '700', color: '#1E293B', fontSize: 15 },
    divider: { height: 1.5, backgroundColor: '#F1F5F9', marginVertical: 16, borderStyle: 'dashed', borderRadius: 1 },
    dividerDark: { backgroundColor: '#334155' },
    totalLabel: { fontSize: 18, fontWeight: '800', color: '#1E293B' },
    totalValue: { fontSize: 24, fontWeight: '900', color: '#0D9488', letterSpacing: -0.5 },

    paymentCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        backgroundColor: '#F0FDFA',
        borderRadius: 20,
        borderWidth: 1.5,
        borderColor: '#0D9488',
        gap: 14
    },
    paymentCardDark: { backgroundColor: '#134E4A', borderColor: '#0D9488' },
    paymentIconBox: { width: 48, height: 48, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
    paymentInfo: { flex: 1 },
    paymentName: { fontWeight: '800', color: '#111827', fontSize: 16 },
    paymentDesc: { fontSize: 12, color: '#64748B', fontWeight: '500', marginTop: 2, lineHeight: 16 },
    activeRadioCircle: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#0D9488', justifyContent: 'center', alignItems: 'center' },
    activeRadioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#0D9488' },

    // Dynamic Payment Option Styles
    paymentOptionCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        backgroundColor: '#FCFDFF',
        borderRadius: 20,
        borderWidth: 1.5,
        borderColor: '#E2E8F0',
        gap: 14,
    },
    paymentOptionCardDark: {
        backgroundColor: '#0f172a',
        borderColor: '#334155',
    },
    paymentOptionSelected: {
        backgroundColor: '#F0FDFA',
        borderColor: '#0D9488',
    },
    paymentOptionSelectedDark: {
        backgroundColor: '#134E4A',
        borderColor: '#0D9488',
    },
    radioCircle: {
        width: 22,
        height: 22,
        borderRadius: 11,
        borderWidth: 2,
        borderColor: '#CBD5E1',
        justifyContent: 'center',
        alignItems: 'center',
    },
    radioCircleActive: {
        borderColor: '#0D9488',
    },
    radioDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: '#0D9488',
    },
    recommendedBadge: {
        backgroundColor: '#FEF3C7',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 6,
    },
    recommendedBadgeText: {
        fontSize: 10,
        fontWeight: '900',
        color: '#B45309',
        letterSpacing: 0.3,
    },
    coinPolicyBanner: {
        flexDirection: 'row',
        backgroundColor: '#F0FDFA',
        borderRadius: 16,
        padding: 14,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: '#99F6E4',
        gap: 10,
        alignItems: 'flex-start',
    },
    coinPolicyBannerDark: {
        backgroundColor: '#134E4A',
        borderColor: '#0D9488',
    },
    coinPolicyTitle: {
        fontSize: 14,
        fontWeight: '800',
        color: '#0F766E',
        marginBottom: 2,
    },
    coinPolicyText: {
        fontSize: 12,
        color: '#115E59',
        lineHeight: 18,
    },

    footer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        padding: 24,
        backgroundColor: '#FFF',
        borderTopLeftRadius: 32,
        borderTopRightRadius: 32,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -10 },
        shadowOpacity: 0.1,
        shadowRadius: 20,
        elevation: 25,
    },
    footerDark: { backgroundColor: '#1e293b' },
    placeOrderBtn: { backgroundColor: '#0D9488', borderRadius: 20, height: 60, justifyContent: 'center', alignItems: 'center', shadowColor: '#0D9488', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.3, shadowRadius: 15, elevation: 8 },
    disabledBtn: { opacity: 0.7 },
    placeOrderText: { color: '#FFF', fontSize: 17, fontWeight: '900', letterSpacing: 0.3 },
});

export default Checkout;
