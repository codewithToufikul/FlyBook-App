import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  SafeAreaView,
  StatusBar,
  Modal,
  FlatList,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { ButtonLoader } from '../../components/common';
import GlassCard from '../../components/ui/GlassCard';
import { useAuth } from '../../hooks/useAuth';
import { countries, Country } from '../../utils/countries';
import { colors, radius, spacing, shadow } from '../../theme/colors';

// Direction B login: ambient light-blue circles behind a glass form card.
// Style/layout only — auth, navigation and element order are unchanged.
const Login = () => {
  const navigation = useNavigation();
  const { loginUser } = useAuth();

  const [loginMode, setLoginMode] = useState<'phone' | 'email'>('phone');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectedCountry, setSelectedCountry] = useState<Country>(countries[0]);
  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const [focusedField, setFocusedField] = useState<'identifier' | 'password' | null>(null);

  const filteredCountries = countries.filter(
    (c) =>
      c.name.toLowerCase().includes(countrySearch.toLowerCase()) ||
      c.dialCode.includes(countrySearch),
  );

  const handleLogin = async () => {
    if (loginMode === 'phone') {
      if (!phoneNumber.trim()) {
        Alert.alert('Error', 'Please enter your phone number');
        return;
      }
    } else {
      if (!email.trim()) {
        Alert.alert('Error', 'Please enter your email address');
        return;
      }
      if (!email.includes('@')) {
        Alert.alert('Error', 'Please enter a valid email address');
        return;
      }
    }

    if (!password.trim()) {
      Alert.alert('Error', 'Please enter your password');
      return;
    }
    setLoading(true);
    try {
      let credentials: any = { password };

      if (loginMode === 'phone') {
        const cleanPhone = phoneNumber.trim().replace(/^0+/, '');
        credentials.number = `${selectedCountry.dialCode}${cleanPhone}`;
      } else {
        credentials.email = email.trim().toLowerCase();
      }

      const { login } = await import('../../services/authServices');
      const response = await login(credentials);
      if (response.success && response.token) {
        if (response.user) await loginUser(response.user);
        Alert.alert('Success', 'Login successful!');
      } else {
        Alert.alert('Error', response.message || 'Login failed');
      }
    } catch (error: any) {
      Alert.alert('Login Failed', error.message || 'Invalid credentials or password');
    } finally {
      setLoading(false);
    }
  };

  const renderCountryItem = ({ item }: { item: Country }) => (
    <TouchableOpacity
      style={styles.countryItem}
      onPress={() => {
        setSelectedCountry(item);
        setShowCountryPicker(false);
        setCountrySearch('');
      }}
    >
      <Text style={styles.countryFlag}>{item.flag}</Text>
      <Text style={styles.countryName}>{item.name}</Text>
      <Text style={styles.countryDialCode}>{item.dialCode}</Text>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />

      {/* Ambient solid circles, partially off-screen */}
      <View pointerEvents="none" style={[styles.circle, styles.circleTop]} />
      <View pointerEvents="none" style={[styles.circle, styles.circleBottom]} />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.keyboardView}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Top Brand Hero Section */}
          <View style={styles.heroSection}>
            <Image source={require('../../assets/logo.png')} style={styles.logo} resizeMode="contain" />
            <Text style={styles.title}>Welcome Back</Text>
            <Text style={styles.subtitle}>
              Sign in to your account to explore and connect
            </Text>
          </View>

          {/* Glass form card */}
          <GlassCard style={styles.formCard}>
            {/* Segmented Mode Switcher */}
            <View style={styles.tabContainer}>
              <TouchableOpacity
                style={[styles.tab, loginMode === 'phone' && styles.activeTab]}
                onPress={() => setLoginMode('phone')}
                activeOpacity={0.8}
                disabled={loading}
              >
                <Ionicons
                  name="call-outline"
                  size={18}
                  color={loginMode === 'phone' ? '#FFFFFF' : colors.textMuted}
                />
                <Text style={[styles.tabText, loginMode === 'phone' && styles.activeTabText]}>
                  Phone
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.tab, loginMode === 'email' && styles.activeTab]}
                onPress={() => setLoginMode('email')}
                activeOpacity={0.8}
                disabled={loading}
              >
                <Ionicons
                  name="mail-outline"
                  size={18}
                  color={loginMode === 'email' ? '#FFFFFF' : colors.textMuted}
                />
                <Text style={[styles.tabText, loginMode === 'email' && styles.activeTabText]}>
                  Email
                </Text>
              </TouchableOpacity>
            </View>

            {/* Phone or Email Input */}
            <View style={styles.inputContainer}>
              <Text style={styles.label}>
                {loginMode === 'phone' ? 'Phone Number' : 'Email Address'}
              </Text>

              {loginMode === 'phone' ? (
                <View
                  style={[
                    styles.inputWrapper,
                    focusedField === 'identifier' && styles.inputWrapperFocused,
                  ]}
                >
                  <TouchableOpacity
                    style={styles.countrySelector}
                    onPress={() => setShowCountryPicker(true)}
                  >
                    <Text style={styles.countryFlagSmall}>{selectedCountry.flag}</Text>
                    <Text style={styles.countryDialText}>{selectedCountry.dialCode}</Text>
                    <Ionicons name="chevron-down" size={14} color={colors.textFaint} />
                  </TouchableOpacity>
                  <TextInput
                    style={styles.input}
                    placeholder="Enter phone number"
                    placeholderTextColor={colors.textFaint}
                    value={phoneNumber}
                    onChangeText={setPhoneNumber}
                    keyboardType="phone-pad"
                    autoCapitalize="none"
                    onFocus={() => setFocusedField('identifier')}
                    onBlur={() => setFocusedField(null)}
                    editable={!loading}
                  />
                </View>
              ) : (
                <View
                  style={[
                    styles.inputWrapper,
                    styles.inputWrapperPadded,
                    focusedField === 'identifier' && styles.inputWrapperFocused,
                  ]}
                >
                  <Ionicons
                    name="mail-outline"
                    size={20}
                    color={focusedField === 'identifier' ? colors.sky : colors.textFaint}
                  />
                  <TextInput
                    style={[styles.input, styles.inputWithIcon]}
                    placeholder="Enter your email address"
                    placeholderTextColor={colors.textFaint}
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    onFocus={() => setFocusedField('identifier')}
                    onBlur={() => setFocusedField(null)}
                    editable={!loading}
                  />
                </View>
              )}
            </View>

            {/* Password Input */}
            <View style={styles.inputContainer}>
              <View style={styles.passwordHeaderRow}>
                <Text style={styles.label}>Password</Text>
                <TouchableOpacity
                  onPress={() => navigation.navigate('ForgotPassword' as never)}
                  disabled={loading}
                >
                  <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
                </TouchableOpacity>
              </View>

              <View
                style={[
                  styles.inputWrapper,
                  styles.inputWrapperPadded,
                  focusedField === 'password' && styles.inputWrapperFocused,
                ]}
              >
                <Ionicons
                  name="lock-closed-outline"
                  size={20}
                  color={focusedField === 'password' ? colors.sky : colors.textFaint}
                />
                <TextInput
                  style={[styles.input, styles.inputWithIcon]}
                  placeholder="Enter your password"
                  placeholderTextColor={colors.textFaint}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  onFocus={() => setFocusedField('password')}
                  onBlur={() => setFocusedField(null)}
                  editable={!loading}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  style={styles.eyeIcon}
                  disabled={loading}
                >
                  <Ionicons
                    name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                    size={20}
                    color={colors.textFaint}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Primary Login Button */}
            <TouchableOpacity
              style={[styles.loginButton, loading && styles.loginButtonDisabled]}
              onPress={handleLogin}
              activeOpacity={0.85}
              disabled={loading}
            >
              {loading ? (
                <ButtonLoader color="#FFFFFF" size="medium" />
              ) : (
                <View style={styles.buttonContent}>
                  <Text style={styles.loginButtonText}>Sign In</Text>
                  <Ionicons name="arrow-forward" size={18} color="#FFFFFF" style={styles.buttonIcon} />
                </View>
              )}
            </TouchableOpacity>

            {/* Divider */}
            <View style={styles.dividerContainer}>
              <View style={styles.divider} />
              <Text style={styles.dividerText}>OR</Text>
              <View style={styles.divider} />
            </View>

            {/* Create Account Action */}
            <TouchableOpacity
              style={styles.createAccountButton}
              onPress={() => navigation.navigate('Step1Name' as never)}
              activeOpacity={0.8}
              disabled={loading}
            >
              <Ionicons name="person-add-outline" size={18} color={colors.primary} />
              <Text style={styles.createAccountText}>Create New Account</Text>
            </TouchableOpacity>
          </GlassCard>
        </ScrollView>

        {/* Country Picker Modal with Search */}
        <Modal visible={showCountryPicker} animationType="slide" transparent={true}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              {/* Handle indicator */}
              <View style={styles.modalHandleContainer}>
                <View style={styles.modalHandle} />
              </View>

              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Select Country</Text>
                <TouchableOpacity onPress={() => setShowCountryPicker(false)}>
                  <Ionicons name="close-circle" size={26} color={colors.textMuted} />
                </TouchableOpacity>
              </View>

              {/* Search Bar inside Modal */}
              <View style={styles.searchBox}>
                <Ionicons name="search-outline" size={18} color={colors.textFaint} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search country name or code..."
                  placeholderTextColor={colors.textFaint}
                  value={countrySearch}
                  onChangeText={setCountrySearch}
                  autoCapitalize="none"
                />
                {countrySearch ? (
                  <TouchableOpacity onPress={() => setCountrySearch('')}>
                    <Ionicons name="close-circle" size={16} color={colors.textFaint} />
                  </TouchableOpacity>
                ) : null}
              </View>

              <FlatList
                data={filteredCountries}
                renderItem={renderCountryItem}
                keyExtractor={(item) => item.code}
                contentContainerStyle={styles.countryList}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              />
            </View>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  circle: {
    position: 'absolute',
    borderRadius: radius.pill,
  },
  circleTop: {
    width: 300,
    height: 300,
    top: -140,
    right: -110,
    backgroundColor: colors.blobBlue,
    opacity: 0.55,
  },
  circleBottom: {
    width: 240,
    height: 240,
    bottom: -120,
    left: -100,
    backgroundColor: colors.blobSky,
    opacity: 0.45,
  },
  keyboardView: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: 30,
    paddingBottom: 40,
  },
  heroSection: {
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  logo: {
    width: 170,
    height: 62,
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: spacing.sm,
    textAlign: 'center',
    color: colors.text,
  },
  subtitle: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
    color: colors.textMuted,
  },
  formCard: {
    width: '100%',
    borderRadius: radius.xl,
    padding: spacing.xl,
  },
  tabContainer: {
    flexDirection: 'row',
    borderRadius: radius.md,
    backgroundColor: colors.iconTile,
    padding: spacing.xs,
    marginBottom: spacing.xl,
    gap: spacing.xs,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: radius.sm,
    gap: spacing.sm,
  },
  activeTab: {
    backgroundColor: colors.primary,
    ...shadow.card,
    shadowColor: colors.primary,
    shadowOpacity: 0.3,
  },
  tabText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textMuted,
  },
  activeTabText: {
    color: '#FFFFFF',
  },
  inputContainer: {
    marginBottom: spacing.lg,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: spacing.sm,
    color: colors.text,
  },
  passwordHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: radius.md,
    borderColor: colors.borderBlue,
    backgroundColor: colors.inputBg,
    overflow: 'hidden',
    height: 56,
  },
  inputWrapperPadded: {
    paddingLeft: 14,
  },
  inputWrapperFocused: {
    borderColor: colors.sky,
  },
  countrySelector: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    height: '100%',
    borderRightWidth: 1,
    borderRightColor: colors.borderBlue,
    gap: spacing.xs + 2,
  },
  countryFlagSmall: {
    fontSize: 18,
  },
  countryDialText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  input: {
    flex: 1,
    height: '100%',
    paddingHorizontal: spacing.md,
    fontSize: 16,
    color: colors.text,
  },
  inputWithIcon: {
    marginLeft: spacing.sm,
  },
  eyeIcon: {
    paddingHorizontal: 14,
    height: '100%',
    justifyContent: 'center',
  },
  loginButton: {
    backgroundColor: colors.primary,
    height: 56,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
    ...shadow.floating,
    shadowColor: colors.primary,
    shadowOpacity: 0.35,
  },
  loginButtonDisabled: {
    opacity: 0.65,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonIcon: {
    marginLeft: 6,
  },
  loginButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  forgotPasswordText: {
    fontSize: 13,
    color: colors.primary,
    fontWeight: '600',
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  divider: {
    flex: 1,
    height: 1,
    backgroundColor: colors.borderBlue,
  },
  dividerText: {
    marginHorizontal: 14,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 1,
    color: colors.textFaint,
  },
  createAccountButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.borderBlue,
    backgroundColor: colors.chip,
    height: 54,
    borderRadius: radius.md,
    gap: spacing.sm,
  },
  createAccountText: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15,27,45,0.45)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    height: '75%',
    borderTopLeftRadius: radius.xl + 4,
    borderTopRightRadius: radius.xl + 4,
    backgroundColor: colors.cardSolid,
  },
  modalHandleContainer: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: spacing.xs,
  },
  modalHandle: {
    width: 38,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.borderBlue,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderBlue,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.text,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: spacing.xl,
    marginVertical: spacing.md,
    paddingHorizontal: 14,
    height: 46,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderBlue,
    backgroundColor: colors.inputBg,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    height: '100%',
    color: colors.text,
  },
  countryList: {
    paddingHorizontal: spacing.xl,
  },
  countryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderBlue,
  },
  countryFlag: {
    fontSize: 24,
    marginRight: 14,
  },
  countryName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
    color: colors.text,
  },
  countryDialCode: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textMuted,
  },
});

export default Login;
