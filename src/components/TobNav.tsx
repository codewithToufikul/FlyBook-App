import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  StatusBar,
  Linking,
  Platform,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, DrawerActions } from '@react-navigation/native';
import StoreIcon from '../icons/StoreIcon';
import LearningIcon from '../icons/LearningIcon';
import FileIcon from '../icons/FileIcon';
import MenuIcon from '../icons/MenuIcon';
import WalletIcon from '../icons/WalletIcon';
import ChannelIcon from '../icons/ChannelIcon';
import MessageIcon from '../icons/MessageIcon';
import CommunityIcon from '../icons/CommunityIcon';
import logo from '../assets/logo.png';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import { useTheme } from '../contexts/ThemeContext';
import Ionicons from 'react-native-vector-icons/Ionicons';
import GlassCard from './ui/GlassCard';
import { colors, darkColors, radius, shadow, spacing } from '../theme';

const TopNav = () => {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const { unreadCount } = useSocket();
  const { isDark } = useTheme();

  const c = isDark ? darkColors : colors;
  const iconColor = c.text;

  const circleButton = [
    styles.circleButton,
    { backgroundColor: c.card, borderColor: c.borderBlue },
  ];
  const tile = [styles.tile, { backgroundColor: c.iconTile }];

  return (
    <SafeAreaView edges={['top']} style={{ backgroundColor: c.background }}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={c.background}
      />

      {/* Main Header */}
      <View style={{ backgroundColor: c.background }}>
        <View style={styles.headerRow}>
          <TouchableOpacity
            onPress={() => navigation.navigate('Home', { screen: 'HomeScreen' })}
            style={styles.logoTouch}
            activeOpacity={0.7}
          >
            <Image
              source={logo}
              style={[styles.logo, isDark && { tintColor: c.text }]}
              resizeMode="contain"
            />
          </TouchableOpacity>
          <View style={styles.headerActions}>
            {/* Community Button */}
            <TouchableOpacity
              style={circleButton}
              onPress={() => navigation.navigate('Home', { screen: 'Communities' })}
              activeOpacity={0.7}
            >
              <CommunityIcon size={24} color={iconColor} />
            </TouchableOpacity>

            {/* FlyBot AI Button */}
            <TouchableOpacity
              style={circleButton}
              onPress={() => navigation.navigate('Home', { screen: 'AiAssistant' })}
              activeOpacity={0.7}
            >
              <Ionicons name="sparkles" size={21} color={c.primary} />
            </TouchableOpacity>

            {/* Messages with Badge */}
            <TouchableOpacity
              style={circleButton}
              onPress={async () => {
                const appUrl = 'flyconnect://';
                try {
                  const isInstalled = await Linking.canOpenURL(appUrl);
                  if (isInstalled) {
                    const ssoUrl = 'flybook://sso-auth?callback=flyconnect';
                    await Linking.openURL(ssoUrl);
                  } else {
                    if (Platform.OS === 'android') {
                      const playStoreUrl = 'market://details?id=com.flyconnect';
                      const webPlayStoreUrl = 'https://play.google.com/store/apps/details?id=com.flyconnect';
                      try {
                        await Linking.openURL(playStoreUrl);
                      } catch {
                        await Linking.openURL(webPlayStoreUrl);
                      }
                    } else {
                      const appStoreUrl = 'itms-apps://itunes.apple.com/app/id6761704543';
                      const webAppStoreUrl = 'https://apps.apple.com/us/app/flyconnect-chat-call/id6761704543';
                      try {
                        await Linking.openURL(appStoreUrl);
                      } catch {
                        await Linking.openURL(webAppStoreUrl);
                      }
                    }
                  }
                } catch (error) {
                  console.error('An error occurred while opening FlyConnect', error);
                }
              }}
              activeOpacity={0.7}
            >
              <MessageIcon size={24} color={iconColor} />
              {unreadCount > 0 && (
                <View
                  style={[
                    styles.badge,
                    { backgroundColor: c.danger, borderColor: c.background },
                  ]}
                >
                  <Text style={styles.badgeText}>
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            {/* Profile or Login */}
            {user ? (
              <TouchableOpacity
                onPress={() => navigation.navigate('Home', { screen: 'Profile' })}
                activeOpacity={0.7}
                style={[styles.avatar, { borderColor: c.sky }]}
              >
                <Image
                  source={{ uri: user.profileImage }}
                  style={styles.avatarImage}
                  resizeMode="cover"
                />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={() => navigation.navigate('Login')}
                style={[styles.loginButton, { backgroundColor: c.primary }]}
                activeOpacity={0.7}
              >
                <Text style={styles.loginText}>Login</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Shortcut strip */}
        <GlassCard
          style={[
            styles.shortcutStrip,
            isDark && { backgroundColor: c.card, borderColor: c.border },
          ]}
        >
          <View style={styles.tileWrap}>
            <TouchableOpacity
              onPress={() => {
                navigation.getParent()?.dispatch(DrawerActions.openDrawer());
              }}
              style={[styles.tile, { backgroundColor: c.primary }]}
              activeOpacity={0.7}
            >
              <MenuIcon size={24} color="#FFFFFF" />
            </TouchableOpacity>
            <View style={[styles.activeDot, { backgroundColor: c.sky }]} />
          </View>

          <View style={styles.tileWrap}>
            <TouchableOpacity
              onPress={() => navigation.navigate('Home', { screen: 'Marketplace' })}
              style={tile}
              activeOpacity={0.7}
            >
              <StoreIcon size={24} color={iconColor} />
            </TouchableOpacity>
            <View style={styles.dotSpacer} />
          </View>

          <View style={styles.tileWrap}>
            <TouchableOpacity
              onPress={() => navigation.navigate('Home', { screen: 'ELearning' })}
              style={tile}
              activeOpacity={0.7}
            >
              <LearningIcon size={26} color={iconColor} />
            </TouchableOpacity>
            <View style={styles.dotSpacer} />
          </View>

          <View style={styles.tileWrap}>
            <TouchableOpacity
              onPress={() => navigation.navigate('Home', { screen: 'PdfStack' })}
              style={tile}
              activeOpacity={0.7}
            >
              <FileIcon size={22} color={iconColor} />
            </TouchableOpacity>
            <View style={styles.dotSpacer} />
          </View>

          <View style={styles.tileWrap}>
            <TouchableOpacity
              onPress={() => navigation.navigate('Home', { screen: 'Library' })}
              style={tile}
              activeOpacity={0.7}
            >
              <WalletIcon size={24} color={iconColor} />
            </TouchableOpacity>
            <View style={styles.dotSpacer} />
          </View>

          <View style={styles.tileWrap}>
            <TouchableOpacity
              onPress={() => navigation.navigate('Home', { screen: 'Channels' })}
              style={tile}
              activeOpacity={0.7}
            >
              <ChannelIcon size={24} color={iconColor} />
            </TouchableOpacity>
            <View style={styles.dotSpacer} />
          </View>
        </GlassCard>
      </View>
    </SafeAreaView>
  );
};

export default TopNav;

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  logoTouch: { flexShrink: 1 },
  logo: { width: 126, height: 42 },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginLeft: spacing.sm,
  },
  circleButton: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.card,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: radius.pill,
    borderWidth: 2,
    overflow: 'hidden',
  },
  avatarImage: { width: '100%', height: '100%' },
  loginButton: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    ...shadow.card,
  },
  loginText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  shortcutStrip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    borderRadius: radius.xl,
  },
  tileWrap: { alignItems: 'center' },
  tile: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeDot: {
    width: 5,
    height: 5,
    borderRadius: radius.pill,
    marginTop: 5,
  },
  dotSpacer: { width: 5, height: 5, marginTop: 5 },
});
