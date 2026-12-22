import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Image,
  ScrollView,
  Modal,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import LinearGradient from 'react-native-linear-gradient';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import OnindoAllBooks from './OnindoAllBooks';
import OnindoMyBooks from './OnindoMyBooks';
import OnindoBookRequests from './OnindoBookRequests';
import TransferHistory from './TransferHistory';
import { FaceCaptureScreen } from './FaceCaptureScreen';

type TabKey = 'allBooks' | 'myBooks' | 'requests' | 'transfers';

interface Tab {
  key: TabKey;
  label: string;
  icon: string;
}

const TABS: Tab[] = [
  { key: 'allBooks', label: 'All Books', icon: 'library' },
  { key: 'myBooks', label: 'My Books', icon: 'bookmark' },
  { key: 'requests', label: 'Requests', icon: 'git-pull-request' },
  { key: 'transfers', label: 'Transfers', icon: 'swap-horizontal' },
];

const OnindoLibrary = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { user } = useAuth();
  const { isDark } = useTheme();

  const [activeTab, setActiveTab] = useState<TabKey>(
    (route.params?.initialTab as TabKey) || 'allBooks',
  );
  const [showFaceCapture, setShowFaceCapture] = useState(false);

  useEffect(() => {
    if (route.params?.initialTab) {
      setActiveTab(route.params.initialTab as TabKey);
    }
  }, [route.params?.initialTab]);

  const bg = isDark ? '#0f172a' : '#F8FAFC';
  const headerBg = isDark ? '#0f172a' : '#FFFFFF';
  const borderColor = isDark ? '#1e293b' : '#F1F5F9';
  const titleColor = isDark ? '#f8fafc' : '#0F172A';
  const btnBg = isDark ? '#1e293b' : '#F1F5F9';
  const activeColor = isDark ? '#a78bfa' : '#7c3aed';

  const renderContent = useCallback(() => {
    switch (activeTab) {
      case 'allBooks':
        return <OnindoAllBooks />;
      case 'myBooks':
        return <OnindoMyBooks />;
      case 'requests':
        return <OnindoBookRequests />;
      case 'transfers':
        return <TransferHistory />;
      default:
        return <OnindoAllBooks />;
    }
  }, [activeTab]);

  return (
    <View style={[styles.container, { backgroundColor: bg }]}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={headerBg}
      />
      <SafeAreaView
        edges={['top']}
        style={[styles.header, { backgroundColor: headerBg, borderBottomColor: borderColor }]}
      >
        {/* Header Row */}
        <View style={styles.headerRow}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={[styles.iconBtn, { backgroundColor: btnBg }]}
          >
            <Ionicons name="arrow-back" size={22} color={isDark ? '#f8fafc' : '#1E293B'} />
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <LinearGradient
              colors={['#7c3aed', '#a78bfa']}
              style={styles.logoGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <Ionicons name="infinite" size={18} color="#fff" />
            </LinearGradient>
            <View>
              <Text style={[styles.headerTitle, { color: titleColor }]}>Onindo</Text>
              <Text style={[styles.headerSubtitle, { color: isDark ? '#64748b' : '#94a3b8' }]}>
                Permanent Book Sharing
              </Text>
            </View>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <TouchableOpacity
              onPress={() => navigation.navigate('NearBooks')}
              style={[styles.iconBtn, { backgroundColor: btnBg, width: 34, height: 34 }]}
            >
              <Ionicons name="map-outline" size={18} color="#0D9488" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setShowFaceCapture(true)}
              style={[styles.iconBtn, { backgroundColor: btnBg, width: 34, height: 34 }]}
            >
              <Ionicons name="scan-outline" size={18} color="#7c3aed" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => navigation.navigate('BreachOfContract')}
              style={[styles.iconBtn, { backgroundColor: isDark ? 'rgba(239,68,68,0.15)' : '#FEE2E2', width: 34, height: 34 }]}
            >
              <Ionicons name="shield" size={18} color="#ef4444" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => navigation.navigate('AddOnindoBook')}
              style={[styles.iconBtn, { backgroundColor: btnBg, width: 34, height: 34 }]}
            >
              <Ionicons name="add" size={22} color={activeColor} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Tab Bar */}
        <View style={styles.tabContainer}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabBar}
          >
            {TABS.map(tab => {
              const isActive = activeTab === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  onPress={() => setActiveTab(tab.key)}
                  activeOpacity={0.8}
                >
                  <View
                    style={[
                      styles.tabItem,
                      { backgroundColor: isDark ? '#1e293b' : '#F1F5F9' },
                      isActive && {
                        backgroundColor: isDark
                          ? 'rgba(124, 58, 237, 0.15)'
                          : 'rgba(124, 58, 237, 0.08)',
                      },
                    ]}
                  >
                    <Ionicons
                      name={isActive ? tab.icon : `${tab.icon}-outline`}
                      size={17}
                      color={isActive ? activeColor : isDark ? '#64748b' : '#64748B'}
                    />
                    <Text
                      style={[
                        styles.tabText,
                        { color: isActive ? activeColor : isDark ? '#64748b' : '#64748B' },
                        isActive && { fontWeight: '800' },
                      ]}
                    >
                      {tab.label}
                    </Text>
                    {isActive && (
                      <LinearGradient
                        colors={['#7c3aed', '#a78bfa']}
                        style={styles.activeIndicator}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                      />
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </SafeAreaView>

      <View style={styles.content}>{renderContent()}</View>

      <Modal visible={showFaceCapture} transparent={false} animationType="slide">
        <FaceCaptureScreen
          onCapture={() => {
            setShowFaceCapture(false);
            Alert.alert('Verified', 'Face verification completed!');
          }}
          onClose={() => setShowFaceCapture(false)}
        />
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    borderBottomWidth: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoGradient: {
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 11,
    fontWeight: '500',
  },
  tabContainer: {
    paddingBottom: 10,
  },
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 10,
  },
  tabItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
    position: 'relative',
    overflow: 'hidden',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '700',
  },
  activeIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
  },
  content: { flex: 1 },
});

export default OnindoLibrary;
