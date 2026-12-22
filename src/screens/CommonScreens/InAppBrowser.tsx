import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Share,
  Linking,
  StatusBar,
  Animated,
} from 'react-native';
import { WebView } from 'react-native-webview';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../contexts/ThemeContext';

const InAppBrowser = ({ route, navigation }: any) => {
  const { url, title } = route.params || { url: 'https://flybook.com.bd', title: 'FlyBook Web' };
  const { isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const webViewRef = useRef<WebView>(null);

  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [currentUrl, setCurrentUrl] = useState(url);
  const [pageTitle, setPageTitle] = useState(title);
  const [canGoBack, setCanGoBack] = useState(false);

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Check out this news: ${currentUrl}`,
        url: currentUrl,
      });
    } catch (error) {
      console.error('Error sharing:', error);
    }
  };

  const handleOpenExternal = () => {
    Linking.openURL(currentUrl).catch(err =>
      console.error("Couldn't load page", err)
    );
  };

  const getDomainName = (link: string) => {
    try {
      const match = link.match(/https?:\/\/(?:www\.)?([^/]+)/i);
      return match ? match[1] : link;
    } catch {
      return link;
    }
  };

  return (
    <View style={[styles.container, isDark && { backgroundColor: '#0f172a' }]}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={isDark ? '#1e293b' : '#FFFFFF'}
      />

      {/* Top Header */}
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + 6 },
          isDark && { backgroundColor: '#1e293b', borderBottomColor: '#334155' },
        ]}
      >
        <TouchableOpacity
          onPress={() => {
            if (canGoBack) {
              webViewRef.current?.goBack();
            } else {
              navigation.goBack();
            }
          }}
          style={styles.headerBtn}
        >
          <Ionicons
            name={canGoBack ? 'chevron-back' : 'close'}
            size={24}
            color={isDark ? '#F8FAFC' : '#1F2937'}
          />
        </TouchableOpacity>

        <View style={styles.titleContainer}>
          <View style={styles.securityRow}>
            <Ionicons name="lock-closed" size={12} color="#10B981" />
            <Text
              style={[styles.domainText, isDark && { color: '#94A3B8' }]}
              numberOfLines={1}
            >
              {getDomainName(currentUrl)}
            </Text>
          </View>
          <Text
            style={[styles.titleText, isDark && { color: '#F8FAFC' }]}
            numberOfLines={1}
          >
            {pageTitle || title}
          </Text>
        </View>

        <View style={styles.actionGroup}>
          <TouchableOpacity
            onPress={() => webViewRef.current?.reload()}
            style={styles.headerBtn}
          >
            <Ionicons
              name="refresh-outline"
              size={20}
              color={isDark ? '#94A3B8' : '#4B5563'}
            />
          </TouchableOpacity>
          <TouchableOpacity onPress={handleShare} style={styles.headerBtn}>
            <Ionicons
              name="share-social-outline"
              size={20}
              color={isDark ? '#94A3B8' : '#4B5563'}
            />
          </TouchableOpacity>
          <TouchableOpacity onPress={handleOpenExternal} style={styles.headerBtn}>
            <Ionicons
              name="open-outline"
              size={20}
              color={isDark ? '#94A3B8' : '#4B5563'}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Thin Progress Indicator Bar */}
      {loading && (
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressBar,
              { width: `${Math.max(progress * 100, 10)}%` },
            ]}
          />
        </View>
      )}

      {/* WebView Content */}
      <WebView
        ref={webViewRef}
        source={{ uri: url }}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        allowsInlineMediaPlayback={true}
        showsHorizontalScrollIndicator={false}
        onLoadStart={() => setLoading(true)}
        onLoadEnd={() => setLoading(false)}
        onLoadProgress={({ nativeEvent }) => setProgress(nativeEvent.progress)}
        onNavigationStateChange={navState => {
          setCurrentUrl(navState.url);
          setCanGoBack(navState.canGoBack);
          if (navState.title) {
            setPageTitle(navState.title);
          }
        }}
        style={styles.webview}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    elevation: 3,
  },
  headerBtn: {
    padding: 6,
  },
  titleContainer: {
    flex: 1,
    marginHorizontal: 8,
  },
  securityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  domainText: {
    fontSize: 11,
    color: '#6B7280',
    fontWeight: '500',
  },
  titleText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1F2937',
  },
  actionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  progressTrack: {
    height: 3,
    backgroundColor: '#E2E8F0',
    width: '100%',
  },
  progressBar: {
    height: 3,
    backgroundColor: '#3B82F6',
  },
  webview: {
    flex: 1,
  },
});

export default InAppBrowser;
