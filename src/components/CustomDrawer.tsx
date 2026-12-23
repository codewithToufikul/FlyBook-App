import React, { useState } from 'react';
import { View, Text, Image, Pressable, Alert, StyleSheet } from 'react-native';
import { DrawerContentScrollView } from '@react-navigation/drawer';
import Ionicons from 'react-native-vector-icons/Ionicons';

import { useAuth } from '../hooks/useAuth';
import { ButtonLoader } from './common';
import { colors, radius, spacing } from '../theme';
import GlassCard from './ui/GlassCard';
import HomeThinIcon from '../icons/HomeThinIcon';
import FriendsIcon from '../icons/FriendsIcon';
import LibraryIcon from '../icons/LibraryIcon';
import ChannelThinIcon from '../icons/ChannelThinIcon';
import MarketThinIcon from '../icons/MarketThinIcon';
import LearningThinIcon from '../icons/LearningThinIcon';
import AudioBookIcon from '../icons/AudioBookIcon';
import WalletShopIcon from '../icons/WalletShopIcon';
import EJobsIcon from '../icons/EJobsIcon';
import OrganizationIcon from '../icons/OrganizationIcon';
import CommunityIcon from '../icons/CommunityIcon';
import SocialResIcon from '../icons/SocialResIcon';
import SettingIcon from '../icons/SettingIcon';
import HelpIcon from '../icons/HelpIcon';
import WalletIcon from '../icons/WalletIcon';
function WalletIconWrapper({ size, color }: { size: number; color: string }) {
  return <WalletIcon size={size} color={color} />;
}
function BreachIconWrapper({ size, color }: { size: number; color: string }) {
  return <Ionicons name="shield" size={size} color={color} />;
}
const MENU_SECTIONS = [
  {
    title: 'Main',
    items: [
      { label: 'Home', icon: HomeThinIcon, route: 'MainTabs' },
      {
        label: 'Friends',
        icon: FriendsIcon,
        route: 'MainTabs',
        params: { screen: 'Home', params: { screen: 'Peoples' } }
      },
      {
        label: 'Library',
        icon: LibraryIcon,
        route: 'MainTabs',
        params: { screen: 'Home', params: { screen: 'Library' } }
      },
      {
        label: 'Breach of Contract',
        icon: BreachIconWrapper,
        route: 'MainTabs',
        params: {
          screen: 'Home',
          params: {
            screen: 'Library',
            params: {
              screen: 'BreachOfContract'
            }
          }
        }
      },
      {
        label: 'Channels',
        icon: ChannelThinIcon,
        route: 'MainTabs',
        params: { screen: 'Home', params: { screen: 'Channels' } }
      },
    ]
  },
  {
    title: 'Services',
    items: [
      {
        label: 'Marketplace',
        icon: MarketThinIcon,
        route: 'MainTabs',
        params: { screen: 'Home', params: { screen: 'Marketplace' } },
      },
      {
        label: 'E-Learning',
        icon: LearningThinIcon,
        route: 'MainTabs',
        params: { screen: 'Home', params: { screen: 'ELearning' } }
      },
      {
        label: 'Audio Books',
        icon: AudioBookIcon,
        route: 'MainTabs',
        params: { screen: 'Home', params: { screen: 'AudioBooks' } }
      },
      {
        label: 'My Wallet',
        icon: WalletIconWrapper,
        route: 'MainTabs',
        params: { screen: 'Home', params: { screen: 'Wallet' } }
      },
      {
        label: 'Wallet Shop',
        icon: WalletShopIcon,
        route: 'MainTabs',
        params: { screen: 'Home', params: { screen: 'WalletShop' } }
      },
      {
        label: 'E-Jobs',
        icon: EJobsIcon,
        route: 'MainTabs',
        params: { screen: 'Home', params: { screen: 'EJobs' } }
      },
    ]
  },
  {
    title: 'Community',
    items: [
      {
        label: 'Communities',
        icon: CommunityIcon,
        route: 'MainTabs',
        params: { screen: 'Home', params: { screen: 'Communities' } }
      },
      {
        label: 'Organizations',
        icon: OrganizationIcon,
        route: 'MainTabs',
        params: { screen: 'Home', params: { screen: 'Organizations' } }
      },
      {
        label: 'Social Response',
        icon: SocialResIcon,
        route: 'MainTabs',
        params: { screen: 'Home', params: { screen: 'Communities', params: { screen: 'SocialResponse' } } }
      },
    ]
  },
  {
    title: 'Support',
    items: [
      { label: 'Settings', icon: SettingIcon, route: 'Settings' },
      // { label: 'Help & Support', icon: HelpIcon, route: 'HelpCenter' },
    ]
  }
];

export default function CustomDrawer(props: any) {
  const { navigation, state } = props;
  const { user, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  // Helper to get the deeply nested active route name
  const getActiveRouteName = (routeState: any): string => {
    if (!routeState || !routeState.routes) return '';
    const route = routeState.routes[routeState.index];

    if (route.state) {
      // Dive into nested state
      return getActiveRouteName(route.state);
    }

    return route.name;
  };

  const activeRouteName = getActiveRouteName(state);

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            setLoggingOut(true);
            try {
              await logout();
              // Navigation will automatically happen via RootNavigator
            } catch (error) {
              console.error('Logout error:', error);
              Alert.alert('Error', 'Failed to logout. Please try again.');
            } finally {
              setLoggingOut(false);
            }
          },
        },
      ]
    );
  };

  const handleNavigation = (item: any) => {
    if (item.params) {
      navigation.navigate(item.route, item.params);
    } else {
      navigation.navigate(item.route);
    }
  };

  // Default avatar if user has none
  const defaultAvatar = 'https://cdn.pixabay.com/photo/2015/10/05/22/37/blank-profile-picture-973460_1280.png';

  return (
    <View style={styles.container}>
      {/* Profile header — glass card (Direction B) */}
      <GlassCard style={styles.headerCard}>
        <Pressable
          onPress={() => navigation.navigate('MainTabs', { screen: 'Home', params: { screen: 'Profile' } })}
          style={styles.headerInner}
          android_ripple={{ color: colors.iconTile }}
        >
          {/* Profile Image with Ring */}
          <View style={styles.avatarWrap}>
            <Image
              source={{ uri: user?.profileImage || defaultAvatar }}
              style={styles.avatar}
            />
            <View style={styles.onlineDot} />
          </View>

          {/* User Info */}
          <View style={styles.headerInfo}>
            <Text style={styles.headerName} numberOfLines={1}>
              {user?.name || 'User'}
            </Text>
            <Text style={styles.headerEmail} numberOfLines={1}>
              {user?.email || 'user@flybook.com'}
            </Text>
            {user?.coins !== undefined && (
              <View style={styles.coinsPill}>
                <Ionicons name="wallet-outline" size={12} color={colors.amber} />
                <Text style={styles.coinsText}>
                  {Number(user.coins || 0).toFixed(2)} coins
                </Text>
              </View>
            )}
          </View>
        </Pressable>
      </GlassCard>

      {/* Menu Content */}
      <DrawerContentScrollView
        {...props}
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {MENU_SECTIONS.map((section) => (
          <View key={section.title} style={styles.section}>
            {/* Section Header */}
            <Text style={styles.sectionLabel}>
              {section.title}
            </Text>

            {/* Section Items */}
            <GlassCard style={styles.sectionCard}>
              {section.items.map((item, itemIndex) => {
                // Check if this item is active
                const isActive = item.params
                  ? activeRouteName === item.params.params.screen
                  : activeRouteName === item.route;

                return (
                  <DrawerItem
                    key={itemIndex}
                    label={item.label}
                    Icon={item.icon}
                    active={isActive}
                    onPress={() => handleNavigation(item)}
                    isLast={itemIndex === section.items.length - 1}
                  />
                );
              })}
            </GlassCard>
          </View>
        ))}

        {/* Logout — red-tint card, in scroll flow so it never covers menu items */}
        <View style={styles.logoutWrap}>
        <Pressable
          onPress={handleLogout}
          disabled={loggingOut}
          style={styles.logoutBtn}
          android_ripple={{ color: colors.dangerTint }}
        >
          {loggingOut ? (
            <ButtonLoader color={colors.danger} size="small" />
          ) : (
            <>
              <Ionicons name="log-out-outline" size={19} color={colors.danger} />
              <Text style={styles.logoutText}>Logout</Text>
            </>
          )}
        </Pressable>
      </View>

        {/* App Version & Branding */}
        <View style={styles.versionWrap}>
          <Text style={styles.versionText}>FlyBook v1.0.0</Text>
          <Text style={[styles.versionText, styles.versionSub]}>Your Social Learning Platform</Text>
        </View>
      </DrawerContentScrollView>

    </View>
  );
}



// Drawer menu row — light-blue icon tile, muted chevron (Direction B)
function DrawerItem({
  label,
  Icon,
  onPress,
  active,
  isLast,
}: {
  key?: React.Key;
  label: string;
  Icon: any;
  onPress: () => void;
  active: boolean;
  isLast: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.row,
        active && styles.rowActive,
        !isLast && styles.rowGap,
      ]}
      android_ripple={{ color: colors.iconTile }}
    >
      {/* Icon tile */}
      <View style={[styles.iconTile, active && styles.iconTileActive]}>
        <Icon size={18} color={active ? '#FFFFFF' : colors.primary} />
      </View>

      {/* Label */}
      <Text style={[styles.rowLabel, active && styles.rowLabelActive]}>
        {label}
      </Text>

      {/* Active Indicator */}
      <View style={styles.rowTrailing}>
        {active && <View style={styles.activeDot} />}
        <Ionicons
          name="chevron-forward"
          size={17}
          color={active ? colors.primary : colors.textFaint}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  headerCard: {
    marginHorizontal: spacing.lg,
    marginTop: 80,
    borderRadius: radius.xl,
  },
  headerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    borderRadius: radius.xl,
  },
  avatarWrap: {
    position: 'relative',
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 3,
    borderColor: colors.blobBlue,
    backgroundColor: colors.iconTile,
  },
  onlineDot: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.success,
    borderWidth: 2.5,
    borderColor: colors.cardSolid,
  },
  headerInfo: {
    flex: 1,
  },
  headerName: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
  },
  headerEmail: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 1,
  },
  coinsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    marginTop: 7,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(232,163,61,0.16)',
  },
  coinsText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#B97A1E',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: spacing.lg,
    paddingBottom: 20,
  },
  section: {
    marginBottom: spacing.xl,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: colors.textFaint,
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.sm,
  },
  sectionCard: {
    marginHorizontal: spacing.lg,
    padding: 6,
    borderRadius: radius.xl,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: radius.md,
  },
  rowActive: {
    backgroundColor: colors.iconTile,
  },
  rowGap: {
    marginBottom: 2,
  },
  iconTile: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.iconTile,
  },
  iconTileActive: {
    backgroundColor: colors.primary,
  },
  rowLabel: {
    flex: 1,
    marginLeft: spacing.md,
    fontSize: 15,
    fontWeight: '500',
    color: colors.text,
  },
  rowLabelActive: {
    fontWeight: '700',
    color: colors.primary,
  },
  rowTrailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primary,
  },
  versionWrap: {
    alignItems: 'center',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xl,
  },
  versionText: {
    fontSize: 12,
    color: colors.textFaint,
  },
  versionSub: {
    marginTop: 4,
  },
  logoutWrap: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    paddingTop: spacing.sm,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: 14,
    borderRadius: radius.lg,
    backgroundColor: colors.dangerTint,
    borderWidth: 1,
    borderColor: 'rgba(214,69,69,0.18)',
  },
  logoutText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.danger,
  },
});