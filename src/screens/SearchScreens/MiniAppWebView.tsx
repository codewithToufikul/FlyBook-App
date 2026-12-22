import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  StatusBar,
  Linking,
} from 'react-native';
import { WebView } from 'react-native-webview';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../contexts/ThemeContext';

const MiniAppWebView = ({ route, navigation }: any) => {
  const { url, title = 'FlyBook Mini-App', color = '#0D9488' } = route.params || {};
  const insets = useSafeAreaInsets();
  const { isDark } = useTheme();
  const webViewRef = useRef<WebView>(null);

  const [canGoBack, setCanGoBack] = useState(false);
  const [loading, setLoading] = useState(true);
  const [currentUrl, setCurrentUrl] = useState(url);

  const bg = isDark ? '#0f172a' : '#ffffff';
  const textPrimary = isDark ? '#f8fafc' : '#0f172a';
  const borderColor = isDark ? '#1e293b' : '#e2e8f0';

  return (
    <View style={[styles.container, { backgroundColor: bg }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* Mini-App Header (WeChat Capsule Style) */}
      <View
        style={[
          styles.header,
          {
            paddingTop: Math.max(insets.top, 10),
            backgroundColor: bg,
            borderBottomColor: borderColor,
          },
        ]}
      >
        <View style={styles.leftActions}>
          <TouchableOpacity
            onPress={() => (canGoBack ? webViewRef.current?.goBack() : navigation.goBack())}
            style={[styles.iconBtn, { backgroundColor: isDark ? '#1e293b' : '#f1f5f9' }]}
          >
            <Ionicons
              name={canGoBack ? 'arrow-back' : 'chevron-back'}
              size={20}
              color={textPrimary}
            />
          </TouchableOpacity>
          <View style={[styles.brandDot, { backgroundColor: color }]} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: textPrimary }]} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.subtitle} numberOfLines={1}>
              {currentUrl}
            </Text>
          </View>
        </View>

        {/* Capsule Actions */}
        <View style={[styles.capsule, { borderColor, backgroundColor: isDark ? '#1e293b' : '#f8fafc' }]}>
          <TouchableOpacity onPress={() => webViewRef.current?.reload()} style={styles.capsuleBtn}>
            <Ionicons name="refresh" size={16} color={textPrimary} />
          </TouchableOpacity>
          <View style={[styles.capsuleDivider, { backgroundColor: borderColor }]} />
          <TouchableOpacity
            onPress={() => currentUrl && Linking.openURL(currentUrl).catch(() => {})}
            style={styles.capsuleBtn}
          >
            <Ionicons name="open-outline" size={16} color={textPrimary} />
          </TouchableOpacity>
          <View style={[styles.capsuleDivider, { backgroundColor: borderColor }]} />
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.capsuleBtn}>
            <Ionicons name="close" size={18} color={textPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      {loading && (
        <View style={styles.loadingBar}>
          <ActivityIndicator size="small" color={color} />
          <Text style={styles.loadingText}>Loading {title}...</Text>
        </View>
      )}

      <WebView
        ref={webViewRef}
        source={{ uri: url }}
        style={{ flex: 1 }}
        javaScriptEnabled
        domStorageEnabled
        geolocationEnabled
        allowsInlineMediaPlayback
        startInLoadingState
        onLoadStart={() => setLoading(true)}
        onLoadEnd={() => setLoading(false)}
        onNavigationStateChange={(navState) => {
          setCanGoBack(navState.canGoBack);
          if (navState.url) setCurrentUrl(navState.url);
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  leftActions: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 10,
    color: '#64748b',
  },
  capsule: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 6,
    height: 32,
  },
  capsuleBtn: {
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  capsuleDivider: {
    width: 1,
    height: 14,
  },
  loadingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 6,
    backgroundColor: 'rgba(13, 148, 136, 0.08)',
  },
  loadingText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0D9488',
  },
});

export default MiniAppWebView;
