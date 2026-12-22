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
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../contexts/ThemeContext';
import { countries, Country } from '../../utils/countries';

const Login = () => {
  const navigation = useNavigation();
  const { loginUser } = useAuth();
  const { isDark } = useTheme();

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

  const bg = isDark ? '#0F172A' : '#FFFFFF';
  const cardBg = isDark ? '#1E293B' : '#F8FAFC';
  const border = isDark ? '#334155' : '#E2E8F0';
  const activeBorder = '#3B82F6';
  const titleColor = isDark ? '#F8FAFC' : '#0F172A';
  const subtitleColor = isDark ? '#94A3B8' : '#64748B';
  const labelColor = isDark ? '#CBD5E1' : '#334155';
  const inputColor = isDark ? '#F1F5F9' : '#1E293B';
  const iconColor = isDark ? '#64748B' : '#94A3B8';
  const activeIconColor = '#3B82F6';
  const tabBg = isDark ? '#1E293B' : '#F1F5F9';

  const renderCountryItem = ({ item }: { item: Country }) => (
    <TouchableOpacity
      style={[styles.countryItem, { borderBottomColor: border }]}
      onPress={() => {
        setSelectedCountry(item);
        setShowCountryPicker(false);
        setCountrySearch('');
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
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.keyboardView}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Top Brand Hero Section */}
          <View style={styles.heroSection}>
            <View style={[styles.logoBadge,]}>
              <Image source={require('../../assets/logo.png')} style={styles.logo} resizeMode="contain" />
            </View>
            <Text style={[styles.title, { color: titleColor }]}>Welcome Back 👋</Text>
            <Text style={[styles.subtitle, { color: subtitleColor }]}>
              Sign in to your account to explore and connect
            </Text>
          </View>

          {/* Segmented Mode Switcher */}
          <View style={[styles.tabContainer, { backgroundColor: tabBg, borderColor: border }]}>
            <TouchableOpacity
              style={[styles.tab, loginMode === 'phone' && styles.activeTab]}
              onPress={() => setLoginMode('phone')}
              activeOpacity={0.8}
              disabled={loading}
            >
              <Ionicons
                name="call-outline"
                size={18}
                color={loginMode === 'phone' ? '#FFFFFF' : iconColor}
              />
              <Text style={[styles.tabText, { color: loginMode === 'phone' ? '#FFFFFF' : subtitleColor }]}>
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
                color={loginMode === 'email' ? '#FFFFFF' : iconColor}
              />
              <Text style={[styles.tabText, { color: loginMode === 'email' ? '#FFFFFF' : subtitleColor }]}>
                Email
              </Text>
            </TouchableOpacity>
          </View>

          {/* Form Card */}
          <View style={styles.formContainer}>
            {/* Phone or Email Input */}
            <View style={styles.inputContainer}>
              <Text style={[styles.label, { color: labelColor }]}>
                {loginMode === 'phone' ? 'Phone Number' : 'Email Address'}
              </Text>

              {loginMode === 'phone' ? (
                <View
                  style={[
                    styles.inputWrapper,
                    {
                      backgroundColor: cardBg,
                      borderColor: focusedField === 'identifier' ? activeBorder : border,
                    },
                  ]}
                >
                  <TouchableOpacity
                    style={[styles.countrySelector, { borderRightColor: border }]}
                    onPress={() => setShowCountryPicker(true)}
                  >
                    <Text style={{ fontSize: 18 }}>{selectedCountry.flag}</Text>
                    <Text style={[styles.countryDialText, { color: inputColor }]}>{selectedCountry.dialCode}</Text>
                    <Ionicons name="chevron-down" size={14} color={iconColor} style={{ marginLeft: 2 }} />
                  </TouchableOpacity>
                  <TextInput
                    style={[styles.input, { color: inputColor }]}
                    placeholder="Enter phone number"
                    placeholderTextColor={isDark ? '#475569' : '#94A3B8'}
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
                    {
                      backgroundColor: cardBg,
                      borderColor: focusedField === 'identifier' ? activeBorder : border,
                      paddingLeft: 14,
                    },
                  ]}
                >
                  <Ionicons
                    name="mail-outline"
                    size={20}
                    color={focusedField === 'identifier' ? activeIconColor : iconColor}
                  />
                  <TextInput
                    style={[styles.input, { color: inputColor, marginLeft: 10 }]}
                    placeholder="Enter your email address"
                    placeholderTextColor={isDark ? '#475569' : '#94A3B8'}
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
                <Text style={[styles.label, { color: labelColor }]}>Password</Text>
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
                  {
                    backgroundColor: cardBg,
                    borderColor: focusedField === 'password' ? activeBorder : border,
                    paddingLeft: 14,
                  },
                ]}
              >
                <Ionicons
                  name="lock-closed-outline"
                  size={20}
                  color={focusedField === 'password' ? activeIconColor : iconColor}
                />
                <TextInput
                  style={[styles.input, { color: inputColor, marginLeft: 10 }]}
                  placeholder="Enter your password"
                  placeholderTextColor={isDark ? '#475569' : '#94A3B8'}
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
                    color={iconColor}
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
                  <Ionicons name="arrow-forward" size={18} color="#FFFFFF" style={{ marginLeft: 6 }} />
                </View>
              )}
            </TouchableOpacity>

            {/* Elegant Divider */}
            <View style={styles.dividerContainer}>
              <View style={[styles.divider, { backgroundColor: border }]} />
              <Text style={[styles.dividerText, { color: subtitleColor }]}>OR</Text>
              <View style={[styles.divider, { backgroundColor: border }]} />
            </View>

            {/* Create Account Action */}
            <TouchableOpacity
              style={[
                styles.createAccountButton,
                { backgroundColor: cardBg, borderColor: isDark ? '#334155' : '#CBD5E1' },
              ]}
              onPress={() => navigation.navigate('Step1Name' as never)}
              activeOpacity={0.8}
              disabled={loading}
            >
              <Ionicons name="person-add-outline" size={18} color="#3B82F6" />
              <Text style={styles.createAccountText}>Create New Account</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>

        {/* Enhanced Country Picker Modal with Search */}
        <Modal visible={showCountryPicker} animationType="slide" transparent={true}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: bg }]}>
              {/* Handle indicator */}
              <View style={styles.modalHandleContainer}>
                <View style={[styles.modalHandle, { backgroundColor: border }]} />
              </View>

              <View style={[styles.modalHeader, { borderBottomColor: border }]}>
                <Text style={[styles.modalTitle, { color: titleColor }]}>Select Country</Text>
                <TouchableOpacity onPress={() => setShowCountryPicker(false)}>
                  <Ionicons name="close-circle" size={26} color={subtitleColor} />
                </TouchableOpacity>
              </View>

              {/* Search Bar inside Modal */}
              <View style={[styles.searchBox, { backgroundColor: cardBg, borderColor: border }]}>
                <Ionicons name="search-outline" size={18} color={iconColor} />
                <TextInput
                  style={[styles.searchInput, { color: inputColor }]}
                  placeholder="Search country name or code..."
                  placeholderTextColor={isDark ? '#475569' : '#94A3B8'}
                  value={countrySearch}
                  onChangeText={setCountrySearch}
                  autoCapitalize="none"
                />
                {countrySearch ? (
                  <TouchableOpacity onPress={() => setCountrySearch('')}>
                    <Ionicons name="close-circle" size={16} color={iconColor} />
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
  container: { flex: 1 },
  keyboardView: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingTop: 30,
    paddingBottom: 40,
  },
  heroSection: {
    alignItems: 'center',
    marginBottom: 28,
  },
  logoBadge: {
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 20,
    marginBottom: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 150,
    height: 55,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: 6,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
  },
  tabContainer: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    marginBottom: 26,
    gap: 4,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 10,
    gap: 8,
  },
  activeTab: {
    backgroundColor: '#3B82F6',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  tabText: {
    fontSize: 15,
    fontWeight: '600',
  },
  formContainer: {
    width: '100%',
  },
  inputContainer: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  passwordHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 14,
    overflow: 'hidden',
    height: 56,
  },
  countrySelector: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: '100%',
    borderRightWidth: 1,
    gap: 6,
  },
  countryDialText: {
    fontSize: 15,
    fontWeight: '600',
  },
  input: {
    flex: 1,
    height: '100%',
    paddingHorizontal: 12,
    fontSize: 16,
  },
  eyeIcon: {
    paddingHorizontal: 14,
    height: '100%',
    justifyContent: 'center',
  },
  loginButton: {
    backgroundColor: '#3B82F6',
    height: 54,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    marginBottom: 20,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 5,
  },
  loginButtonDisabled: {
    opacity: 0.65,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  forgotPasswordText: {
    fontSize: 13,
    color: '#3B82F6',
    fontWeight: '600',
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  divider: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    marginHorizontal: 14,
    fontSize: 13,
    fontWeight: '600',
  },
  createAccountButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    height: 52,
    borderRadius: 14,
    gap: 8,
  },
  createAccountText: {
    color: '#3B82F6',
    fontSize: 15,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    height: '75%',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
  },
  modalHandleContainer: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 4,
  },
  modalHandle: {
    width: 38,
    height: 5,
    borderRadius: 3,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '700',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginVertical: 12,
    paddingHorizontal: 14,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    height: '100%',
  },
  countryList: {
    paddingHorizontal: 20,
  },
  countryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
  },
  countryFlag: {
    fontSize: 24,
    marginRight: 14,
  },
  countryName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
  },
  countryDialCode: {
    fontSize: 15,
    fontWeight: '600',
  },
});

export default Login;