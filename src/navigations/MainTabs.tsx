import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
    createBottomTabNavigator,
    type BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useSocket } from '../contexts/SocketContext';
import { useTheme } from '../contexts/ThemeContext';
import ErrorBoundary from '../components/ErrorBoundary';
import { colors, darkColors, radius, shadow, spacing } from '../theme';
import HomeStack from './stacks/HomeStacks';
import SearchStack from './stacks/SearchStacks';
import OpinionStack from './stacks/OpimionStack';
import NearByBookStack from './stacks/NearByBookStack';
import NotificationStack from './stacks/NotificationStack';

const Tab = createBottomTabNavigator();

const withErrorBoundary = (Component: React.ComponentType<any>, name: string) => {
    const WrappedScreen = (props: any) => (
        <ErrorBoundary fallbackMessage={`Something went wrong in ${name}. Tap retry to reload.`}>
            <Component {...props} />
        </ErrorBoundary>
    );
    WrappedScreen.displayName = `ErrorBoundary(${name})`;
    return WrappedScreen;
};

const SafeNearBooks = withErrorBoundary(NearByBookStack, 'Near Books');
const SafeNotifications = withErrorBoundary(NotificationStack, 'Notifications');
const SafeSearch = withErrorBoundary(SearchStack, 'Search');
// Route name stays 'Opinion' for compatibility; it now hosts the
// Journal (the former Home feed), so the tab label/icon say Journal.
const SafeOpinion = withErrorBoundary(OpinionStack, 'Journal');
const SafeHome = withErrorBoundary(HomeStack, 'Home');

const TAB_ICONS: Record<string, string> = {
    NearBooks: 'location-outline',
    Notifications: 'notifications-outline',
    Search: 'search-outline',
    Opinion: 'journal-outline',
    Home: 'home-outline',
};

// Floating glass pill tab bar: the active tab sits on a primary pill,
// the rest stay muted. Route order, labels and the notification badge
// are unchanged from the default bar.
function FloatingTabBar({
    state,
    descriptors,
    navigation,
    badgeCount,
    isDark,
}: BottomTabBarProps & { badgeCount: number; isDark: boolean }) {
    const insets = useSafeAreaInsets();
    const c = isDark ? darkColors : colors;

    return (
        <View
            style={[
                styles.barWrap,
                { bottom: insets.bottom + spacing.md },
            ]}
            pointerEvents="box-none"
        >
            <View
                style={[
                    styles.bar,
                    {
                        backgroundColor: isDark
                            ? 'rgba(19,31,51,0.92)'
                            : 'rgba(255,255,255,0.92)',
                        borderColor: c.borderBlue,
                    },
                ]}
            >
                {state.routes.map((route, index) => {
                    const { options } = descriptors[route.key];
                    const label =
                        typeof options.tabBarLabel === 'string'
                            ? options.tabBarLabel
                            : route.name;
                    const isFocused = state.index === index;
                    const showBadge =
                        route.name === 'Notifications' && badgeCount > 0;

                    const onPress = () => {
                        const event = navigation.emit({
                            type: 'tabPress',
                            target: route.key,
                            canPreventDefault: true,
                        });
                        if (!isFocused && !event.defaultPrevented) {
                            navigation.navigate(route.name, route.params);
                        }
                    };

                    const onLongPress = () => {
                        navigation.emit({
                            type: 'tabLongPress',
                            target: route.key,
                        });
                    };

                    return (
                        <TouchableOpacity
                            key={route.key}
                            accessibilityRole="button"
                            accessibilityState={
                                isFocused ? { selected: true } : {}
                            }
                            accessibilityLabel={options.tabBarAccessibilityLabel}
                            testID={options.tabBarButtonTestID}
                            onPress={onPress}
                            onLongPress={onLongPress}
                            activeOpacity={0.8}
                            style={[
                                styles.tabItem,
                                isFocused && { backgroundColor: c.primary },
                            ]}
                        >
                            <View>
                                <Ionicons
                                    name={TAB_ICONS[route.name] ?? 'home-outline'}
                                    size={22}
                                    color={isFocused ? '#FFFFFF' : c.textMuted}
                                />
                                {showBadge && (
                                    <View
                                        style={[
                                            styles.badge,
                                            { backgroundColor: c.danger },
                                        ]}
                                    >
                                        <Text style={styles.badgeText}>
                                            {badgeCount > 99 ? '99+' : badgeCount}
                                        </Text>
                                    </View>
                                )}
                            </View>
                            <Text
                                numberOfLines={1}
                                style={[
                                    styles.tabLabel,
                                    {
                                        color: isFocused
                                            ? '#FFFFFF'
                                            : c.textMuted,
                                        fontWeight: isFocused ? '700' : '500',
                                    },
                                ]}
                            >
                                {label}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>
        </View>
    );
}

export default function MainTabs() {
    const { unreadNotifyCount } = useSocket();
    const { isDark } = useTheme();

    return (
        <Tab.Navigator
            initialRouteName="Home"
            screenOptions={{ headerShown: false }}
            tabBar={(props) => (
                <FloatingTabBar
                    {...props}
                    badgeCount={unreadNotifyCount}
                    isDark={isDark}
                />
            )}
        >
            <Tab.Screen name="NearBooks" component={SafeNearBooks} />
            <Tab.Screen name="Notifications" component={SafeNotifications} />
            <Tab.Screen name="Search" component={SafeSearch} />
            <Tab.Screen name="Opinion" component={SafeOpinion} options={{ tabBarLabel: 'Journal' }} />
            <Tab.Screen name="Home" component={SafeHome} />
        </Tab.Navigator>
    );
}

const styles = StyleSheet.create({
    barWrap: {
        position: 'absolute',
        left: spacing.lg,
        right: spacing.lg,
    },
    bar: {
        flexDirection: 'row',
        alignItems: 'center',
        height: 66,
        borderRadius: radius.pill,
        borderWidth: 1,
        paddingHorizontal: 6,
        paddingVertical: 6,
        ...shadow.floating,
    },
    tabItem: {
        flex: 1,
        height: '100%',
        borderRadius: 26,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
        paddingHorizontal: 2,
    },
    tabLabel: { fontSize: 10 },
    badge: {
        position: 'absolute',
        top: -5,
        right: -12,
        minWidth: 17,
        height: 17,
        borderRadius: radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 4,
    },
    badgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '700' },
});
