import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, Alert, StatusBar,
  Modal, FlatList,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../../contexts/ThemeContext';
import { countries, Country } from '../../../utils/countries';
import { ButtonLoader } from '../../../components/common';
import { sendSmsOtp, sendEmailRegisterOtp } from '../../../services/authServices';

const Step4Phone = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { firstName, lastName, email } = route.params as any;
  const { isDark } = useTheme();

  const [phoneNumber, setPhoneNumber] = useState('');
  const [selectedCountry, setSelectedCountry] = useState<Country>(countries[0]);
  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [loading, setLoading] = useState(false);

  // Email state for international flow (if skipped in Step 2)
  const [userEmail, setUserEmail] = useState(email || '');
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [modalEmailInput, setModalEmailInput] = useState('');

  /** Returns true if the selected country is Bangladesh */
  const isBangladesh = () => selectedCountry.dialCode === '+880';

  /** Send Email OTP helper */
  const sendOtpToEmail = async (emailToSend: string, fullPhone: string) => {
    setLoading(true);
    try {
      const response = await sendEmailRegisterOtp(emailToSend);
      if (response.success) {
        setShowEmailModal(false);
        (navigation as any).navigate('Step3Verify', {
          firstName,
          lastName,
          email: emailToSend,
          phone: fullPhone,
          mode: 'EMAIL',
        });
      } else {
        Alert.alert('Error', response.message || 'Failed to send email verification code.');
      }
    } catch (error: any) {
      console.error('Email OTP Error:', error);
      Alert.alert('Error', error.message || 'Could not send email code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleNext = async () => {
    let cleanPhone = phoneNumber.trim().replace(/^0+/, '');

    if (!cleanPhone) {
      Alert.alert('Phone Number Required', 'Please enter your phone number to receive a verification code.');
      return;
    }

    if (cleanPhone.length < 6 || cleanPhone.length > 15) {
      Alert.alert('Invalid Phone Number', 'Please enter a valid phone number');
      return;
    }

    const fullPhoneNumber = `${selectedCountry.dialCode}${cleanPhone}`;

    if (isBangladesh()) {
      // ── BD flow: send SMS OTP via MimSMS ──────────────────────────
      setLoading(true);
      try {
        const response = await sendSmsOtp(fullPhoneNumber);
        if (response.success) {
          (navigation as any).navigate('Step3Verify', {
            firstName,
            lastName,
            email: userEmail,
            phone: fullPhoneNumber,
            mode: 'SMS',
          });
        } else {
          Alert.alert('Error', response.message || 'Failed to send verification code.');
        }
      } catch (error: any) {
        console.error('SMS OTP Error:', error);
        Alert.alert('Verification Failed', error.message || 'Could not send SMS code. Please try again.');
      } finally {
        setLoading(false);
      }
    } else {
      // ── International flow: email OTP ─────────────────────────────
      const activeEmail = userEmail.trim();
      if (activeEmail) {
        // User already entered email in Step 2 -> send code directly
        sendOtpToEmail(activeEmail, fullPhoneNumber);
      } else {
        // User skipped email in Step 2 -> open Modal to prompt for email
        setShowEmailModal(true);
      }
    }
  };

  /** Handle modal "Send Code" click for international user */
  const handleModalSendCode = () => {
    const cleanEmail = modalEmailInput.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!cleanEmail || !emailRegex.test(cleanEmail)) {
      Alert.alert('Invalid Email', 'Please enter a valid email address to receive the verification code.');
      return;
    }
    const cleanPhone = phoneNumber.trim().replace(/^0+/, '');
    const fullPhoneNumber = `${selectedCountry.dialCode}${cleanPhone}`;
    setUserEmail(cleanEmail);
    sendOtpToEmail(cleanEmail, fullPhoneNumber);
  };

  const bg = isDark ? '#0f172a' : '#FFFFFF';
  const cardBg = isDark ? '#1e293b' : '#F8FAFC';
  const border = isDark ? '#334155' : '#E2E8F0';
  const titleColor = isDark ? '#f8fafc' : '#1E293B';
  const subtitleColor = isDark ? '#64748b' : '#64748B';
  const inputColor = isDark ? '#f1f5f9' : '#1E293B';
  const backBtnBg = isDark ? '#1e293b' : '#F1F5F9';
  const dotInactive = isDark ? '#334155' : '#E2E8F0';
  const infoBg = isDark ? 'rgba(59, 130, 246, 0.1)' : '#EFF6FF';
  const infoText = isDark ? '#60A5FA' : '#1E40AF';

  const renderCountryItem = ({ item }: { item: Country }) => (
    <TouchableOpacity
      style={[styles.countryItem, { borderBottomColor: border }]}
      onPress={() => {
        setSelectedCountry(item);
        setShowCountryPicker(false);
      }}
    >
      <Text style={styles.countryFlag}>{item.flag}</Text>
      <Text style={[styles.countryName, { color: titleColor }]}>{item.name}</Text>
      <Text style={[styles.countryDialCode, { color: subtitleColor }]}>{item.dialCode}</Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: bg }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={bg} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={[styles.backButton, { backgroundColor: backBtnBg }]} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color={isDark ? '#f8fafc' : '#1E293B'} />
          </TouchableOpacity>
          <View style={styles.progressContainer}>
            {[0, 1, 2, 3, 4, 5].map(i => (
              <View key={i} style={[styles.progressDot, { backgroundColor: i <= 3 ? '#3B82F6' : dotInactive, width: i <= 3 ? 24 : 8 }]} />
            ))}
          </View>
          <View style={styles.placeholder} />
        </View>

        {/* Content */}
        <View style={styles.formContainer}>
          <Text style={[styles.title, { color: titleColor }]}>Add your phone number</Text>
          <Text style={[styles.subtitle, { color: subtitleColor }]}>Enter your phone number for account security and recovery.</Text>

          <View style={styles.inputContainer}>
            <View style={[styles.phoneInputWrapper, { backgroundColor: cardBg, borderColor: border }]}>
              <TouchableOpacity
                style={[styles.countryCode, { borderRightColor: border }]}
                onPress={() => setShowCountryPicker(true)}
              >
                <Text style={[styles.countryCodeText, { color: inputColor }]}>
                  {selectedCountry.flag} {selectedCountry.dialCode}
                </Text>
                <Ionicons name="chevron-down" size={14} color={iconColor} style={{ marginLeft: 4 }} />
              </TouchableOpacity>
              <TextInput
                style={[styles.phoneInput, { color: inputColor }]}
                placeholder="Phone number"
                placeholderTextColor={isDark ? '#475569' : '#94A3B8'}
                value={phoneNumber}
                onChangeText={setPhoneNumber}
                keyboardType="phone-pad"
                autoFocus
              />
            </View>
          </View>

          <View style={[styles.infoBox, { backgroundColor: infoBg }]}>
            <Ionicons name="information-circle-outline" size={20} color={infoText} />
            <Text style={[styles.infoText, { color: infoText }]}>
              We'll use this for your FlyBook account security.
            </Text>
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.nextButton, (!phoneNumber.trim() || loading) && styles.nextButtonDisabled]}
            onPress={handleNext}
            disabled={!phoneNumber.trim() || loading}
          >
            {loading ? (
              <ButtonLoader color="#FFFFFF" size="medium" />
            ) : (
              <Text style={styles.nextButtonText}>Send Code</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Country Picker Modal */}
        <Modal visible={showCountryPicker} animationType="slide" transparent={true}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: bg }]}>
              <View style={[styles.modalHeader, { borderBottomColor: border }]}>
                <Text style={[styles.modalTitle, { color: titleColor }]}>Select Country</Text>
                <TouchableOpacity onPress={() => setShowCountryPicker(false)}>
                  <Ionicons name="close" size={28} color={titleColor} />
                </TouchableOpacity>
              </View>
              <FlatList
                data={countries}
                renderItem={renderCountryItem}
                keyExtractor={(item) => item.code}
                contentContainerStyle={styles.countryList}
                showsVerticalScrollIndicator={false}
              />
            </View>
          </View>
        </Modal>

        {/* Email Input Modal for International Users who skipped email */}
        <Modal visible={showEmailModal} animationType="fade" transparent={true}>
          <View style={styles.emailModalOverlay}>
            <View style={[styles.emailModalContent, { backgroundColor: bg, borderColor: border }]}>
              <View style={styles.emailModalHeader}>
                <Ionicons name="mail" size={32} color="#3B82F6" />
                <Text style={[styles.emailModalTitle, { color: titleColor }]}>Email Required for Verification</Text>
                <Text style={[styles.emailModalSubtitle, { color: subtitleColor }]}>
                  Since you selected an international number, please enter your email address to receive the 6-digit verification code.
                </Text>
              </View>

              <TextInput
                style={[styles.emailModalInput, { backgroundColor: cardBg, borderColor: border, color: inputColor }]}
                placeholder="Enter your email address"
                placeholderTextColor={isDark ? '#475569' : '#94A3B8'}
                value={modalEmailInput}
                onChangeText={setModalEmailInput}
                keyboardType="email-address"
                autoCapitalize="none"
                autoFocus
              />

              <View style={styles.emailModalActions}>
                <TouchableOpacity
                  style={[styles.emailModalCancelBtn, { backgroundColor: cardBg }]}
                  onPress={() => setShowEmailModal(false)}
                  disabled={loading}
                >
                  <Text style={[styles.emailModalCancelText, { color: subtitleColor }]}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.emailModalSubmitBtn, (!modalEmailInput.trim() || loading) && styles.nextButtonDisabled]}
                  onPress={handleModalSendCode}
                  disabled={!modalEmailInput.trim() || loading}
                >
                  {loading ? (
                    <ButtonLoader color="#FFFFFF" size="medium" />
                  ) : (
                    <Text style={styles.nextButtonText}>Send Code</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const iconColor = '#64748B';

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 20 },
  backButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  progressContainer: { flexDirection: 'row', gap: 8 },
  progressDot: { height: 8, borderRadius: 4 },
  placeholder: { width: 40 },
  formContainer: { flex: 1, paddingHorizontal: 24, paddingTop: 20 },
  title: { fontSize: 28, fontWeight: 'bold', marginBottom: 8 },
  subtitle: { fontSize: 16, marginBottom: 32, lineHeight: 24 },
  inputContainer: { marginBottom: 24 },
  phoneInputWrapper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  countryCode: { paddingHorizontal: 12, paddingVertical: 16, borderRightWidth: 1, flexDirection: 'row', alignItems: 'center' },
  countryCodeText: { fontSize: 16, fontWeight: '500' },
  phoneInput: { flex: 1, paddingHorizontal: 16, paddingVertical: 16, fontSize: 16 },
  infoBox: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 12, gap: 12 },
  infoText: { flex: 1, fontSize: 14, lineHeight: 20 },
  footer: { padding: 24, paddingBottom: 34 },
  nextButton: {
    backgroundColor: '#3B82F6', paddingVertical: 16, borderRadius: 12, alignItems: 'center',
    shadowColor: '#3B82F6', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
  },
  nextButtonDisabled: { backgroundColor: '#CBD5E1', shadowOpacity: 0 },
  nextButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { height: '70%', borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1 },
  modalTitle: { fontSize: 20, fontWeight: 'bold' },
  countryList: { paddingHorizontal: 20 },
  countryItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1 },
  countryFlag: { fontSize: 24, marginRight: 16 },
  countryName: { flex: 1, fontSize: 16, fontWeight: '500' },
  countryDialCode: { fontSize: 16 },
  emailModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20 },
  emailModalContent: { width: '100%', borderRadius: 20, borderWidth: 1, padding: 24, shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.25, shadowRadius: 20, elevation: 10 },
  emailModalHeader: { alignItems: 'center', marginBottom: 20 },
  emailModalTitle: { fontSize: 20, fontWeight: 'bold', marginTop: 12, marginBottom: 8, textAlign: 'center' },
  emailModalSubtitle: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  emailModalInput: { width: '100%', borderWidth: 1, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14, fontSize: 16, marginBottom: 24 },
  emailModalActions: { flexDirection: 'row', gap: 12 },
  emailModalCancelBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  emailModalCancelText: { fontSize: 15, fontWeight: '600' },
  emailModalSubmitBtn: { flex: 1, backgroundColor: '#3B82F6', paddingVertical: 14, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});

export default Step4Phone;
