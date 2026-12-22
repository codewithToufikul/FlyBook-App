import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    FlatList,
    Image,
    TouchableOpacity,
    TextInput,
    ActivityIndicator,
    Dimensions,
    StatusBar,
    Modal,
    ScrollView,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { get, post } from '../../services/api';
import TobNav from '../../components/TobNav';
import { useAuth } from '../../contexts/AuthContext';
import Toast from 'react-native-toast-message';
import { handleImageUpload } from '../../utils/imageUpload';
import CustomHeader from '../../components/common/CustomHeader';
import { useTheme } from '../../contexts/ThemeContext';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width } = Dimensions.get('window');

interface Channel {
    _id: string;
    name: string;
    description: string;
    avatar: string;
    lastMessage?: string;
    lastMessageAt?: string;
    time?: string;
    isOnline?: boolean;
    members?: string[];
}

import { bdNewsPortals, NewsPortal } from '../../utils/newsPortals';

const PINNED_KEY = 'flybook_pinned_channels';

const fetchChannels = async (): Promise<Channel[]> => {
    try {
        const response = await get<any>('/api/channels');
        return Array.isArray(response) ? response : (response?.channels || []);
    } catch (error) {
        console.error('Error fetching channels:', error);
        return [];
    }
};

const NewsPortalItemCard = ({ item, isDark, onPress }: { item: NewsPortal; isDark: boolean; onPress: () => void }) => {
    const [imageError, setImageError] = useState(false);

    return (
        <TouchableOpacity
            style={[
                styles.newsCard,
                isDark && { backgroundColor: '#1e293b', borderColor: '#334155' }
            ]}
            onPress={onPress}
            activeOpacity={0.8}
        >
            <View style={[styles.newsLogoBox, { borderColor: item.accentColor + '40', backgroundColor: isDark ? '#0f172a' : '#FAFAFA' }]}>
                {!imageError ? (
                    <Image
                        source={{ uri: item.logo }}
                        style={styles.newsLogo}
                        resizeMode="contain"
                        onError={() => setImageError(true)}
                    />
                ) : (
                    <View style={[styles.fallbackIcon, { backgroundColor: item.accentColor }]}>
                        <Text style={styles.fallbackIconText}>{item.banglaName?.[0] || item.name?.[0]}</Text>
                    </View>
                )}
            </View>
            <View style={styles.newsInfo}>
                <View style={styles.newsHeaderRow}>
                    <Text style={[styles.newsBanglaName, isDark && { color: '#F8FAFC' }]} numberOfLines={1}>{item.banglaName}</Text>
                    <View style={[styles.categoryBadge, { backgroundColor: item.accentColor + '25' }]}>
                        <Text style={[styles.categoryBadgeText, { color: item.accentColor }]}>{item.category}</Text>
                    </View>
                </View>
                <Text style={[styles.newsEnglishName, isDark && { color: '#94A3B8' }]} numberOfLines={1}>{item.name}</Text>
                <Text style={[styles.newsTagline, isDark && { color: '#64748B' }]} numberOfLines={1}>{item.tagline}</Text>
            </View>
            <View style={[styles.readBtn, { backgroundColor: item.accentColor }]}>
                <Ionicons name="newspaper-outline" size={14} color="#FFFFFF" />
                <Text style={styles.readBtnText}>পড়ুন</Text>
            </View>
        </TouchableOpacity>
    );
};

const Channels = ({ navigation }: any) => {
    const { user } = useAuth();
    const { isDark } = useTheme();
    const [activeTab, setActiveTab] = useState<'channels' | 'news'>('channels');
    const [newsCategory, setNewsCategory] = useState<string>('All');
    const [searchQuery, setSearchQuery] = useState('');
    const [isCreateModalVisible, setCreateModalVisible] = useState(false);
    const [newChannel, setNewChannel] = useState({ name: '', description: '', avatar: '' });
    const [isCreating, setCreating] = useState(false);
    const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
    const [pinnedIds, setPinnedIds] = useState<string[]>([]);
    const [selectedArticle, setSelectedArticle] = useState<any>(null);

    const { data: builtInNews = [], isLoading: newsLoading, refetch: refetchNews } = useQuery({
        queryKey: ['built-in-news-articles'],
        queryFn: async () => {
            try {
                const res = await get<any>('/api/news-articles');
                return res?.data || [];
            } catch {
                return [];
            }
        },
    });

    const filteredBuiltInNews = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return builtInNews;
        return builtInNews.filter((art: any) =>
            art.title?.toLowerCase().includes(q) ||
            art.category?.toLowerCase().includes(q) ||
            art.content?.toLowerCase().includes(q)
        );
    }, [builtInNews, searchQuery]);

    // Filtered News Portals based on search & category
    const filteredNewsPortals = useMemo(() => {
        return bdNewsPortals.filter(portal => {
            const matchesCat = newsCategory === 'All' || portal.category === newsCategory;
            const matchesSearch = portal.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                portal.banglaName.includes(searchQuery) ||
                portal.tagline.toLowerCase().includes(searchQuery.toLowerCase());
            return matchesCat && matchesSearch;
        });
    }, [newsCategory, searchQuery]);

    // Load pinned channels from AsyncStorage on mount
    useEffect(() => {
        AsyncStorage.getItem(PINNED_KEY).then(raw => {
            if (raw) {
                try { setPinnedIds(JSON.parse(raw)); } catch {}
            }
        });
    }, []);


    const togglePin = useCallback((channelId: string) => {
        setPinnedIds(prev => {
            const next = prev.includes(channelId)
                ? prev.filter(id => id !== channelId)
                : [...prev, channelId];
            AsyncStorage.setItem(PINNED_KEY, JSON.stringify(next));
            return next;
        });
    }, []);

    const { data: channels = [], isLoading, refetch, isFetching } = useQuery({
        queryKey: ['channels'],
        queryFn: fetchChannels,
    });

    const filteredChannels = useMemo(() => {
        return channels.filter(channel =>
            channel.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            channel.description?.toLowerCase().includes(searchQuery.toLowerCase())
        );
    }, [channels, searchQuery]);

    // Address matching logic similar to web
    const matchedChannels = useMemo(() => {
        if (!user) return [];
        const getAddressParts = (addr: string) =>
            (addr || "").toLowerCase()
                .split(/[\s,]+/)
                .filter(part => part.length > 2);

        const cityParts = getAddressParts(user.currentCity || '');
        const hometownParts = getAddressParts(user.hometown || '');
        const allParts = [...new Set([...cityParts, ...hometownParts])];

        if (allParts.length === 0) return [];

        return channels.filter(channel => {
            const channelName = channel.name?.toLowerCase() || "";
            return allParts.some(part => channelName.includes(part) || part.includes(channelName));
        });
    }, [channels, user]);

    // Pinned channels (from filteredChannels)
    const pinnedChannels = useMemo(() => {
        return filteredChannels.filter(c => pinnedIds.includes(c._id));
    }, [filteredChannels, pinnedIds]);

    // Non-pinned, non-matched channels
    const displayChannels = useMemo(() => {
        const matchedIds = new Set(matchedChannels.map(c => c._id));
        return filteredChannels.filter(c => !matchedIds.has(c._id) && !pinnedIds.includes(c._id));
    }, [filteredChannels, matchedChannels, pinnedIds]);

    const handleCreateChannel = async () => {
        if (!newChannel.name.trim()) {
            Toast.show({ type: 'error', text1: 'Name is required' });
            return;
        }

        setCreating(true);
        try {
            const channelData = {
                creator: user?._id,
                name: newChannel.name.trim(),
                description: newChannel.description.trim(),
                avatar: newChannel.avatar || "https://i.ibb.co/YDyHdGX/default-channel.jpg",
                lastMessage: "Channel created! Welcome everyone! 🎉",
                members: [user?._id],
                status: "pending",
            };

            await post('/api/channels', channelData);
            Toast.show({ type: 'success', text1: 'Channel created successfully!' });
            setNewChannel({ name: '', description: '', avatar: '' });
            setCreateModalVisible(false);
            refetch();
        } catch (error) {
            console.error('Error creating channel:', error);
            Toast.show({ type: 'error', text1: 'Failed to create channel' });
        } finally {
            setCreating(false);
        }
    };

    const handleAvatarUpload = async () => {
        try {
            setIsUploadingAvatar(true);
            const imageUrl = await handleImageUpload();
            if (imageUrl) {
                setNewChannel(prev => ({ ...prev, avatar: imageUrl }));
                Toast.show({ type: 'success', text1: 'Image uploaded successfully!' });
            }
        } catch (error: any) {
            if (error.message.includes('User cancelled')) return;
            console.error('Avatar upload error:', error);
            Toast.show({ type: 'error', text1: 'Upload failed' });
        } finally {
            setIsUploadingAvatar(false);
        }
    };

    const renderChannelItem = ({ item, isMatched, isPinned }: { item: Channel, isMatched?: boolean, isPinned?: boolean }) => {
        const pinned = pinnedIds.includes(item._id);
        return (
        <TouchableOpacity
            style={[
                styles.channelCard,
                isDark && { backgroundColor: '#1e293b', borderColor: '#334155' },
                isMatched && (isDark ? styles.matchedCardDark : styles.matchedCard),
                isPinned && (isDark ? styles.pinnedCardDark : styles.pinnedCard),
            ]}
            onPress={() => navigation.navigate('ChannelChat', { channelId: item._id, channelName: item.name })}
            activeOpacity={0.7}
        >
            <View style={styles.avatarContainer}>
                <Image
                    source={{ uri: item.avatar || 'https://i.ibb.co/YDyHdGX/default-channel.jpg' }}
                    style={[styles.avatar, isDark && { backgroundColor: '#0f172a' }]}
                />
                {item.isOnline && <View style={[styles.onlineBadge, isDark && { borderColor: '#1e293b' }]} />}
            </View>
            <View style={styles.channelInfo}>
                <View style={styles.channelHeader}>
                    <Text style={[styles.channelName, isDark && { color: '#F8FAFC' }]} numberOfLines={1}>{item.name}</Text>
                    {isMatched && (
                        <View style={[styles.locationBadge, isDark && { backgroundColor: '#1e3a8a' }]}>
                            <Ionicons name="location" size={10} color={isDark ? "#60A5FA" : "#3B82F6"} />
                            <Text style={[styles.locationBadgeText, isDark && { color: '#60A5FA' }]}>Matched</Text>
                        </View>
                    )}
                    {item.members && item.members.length > 0 ? (
                        <View style={[styles.locationBadge, { backgroundColor: isDark ? '#1e3a8a' : '#EFF6FF', marginLeft: 6 }]}>
                            <Ionicons name="people" size={10} color={isDark ? "#60A5FA" : "#3B82F6"} />
                            <Text style={[styles.locationBadgeText, { color: isDark ? '#60A5FA' : '#3B82F6' }]}>{item.members.length}</Text>
                        </View>
                    ) : null}
                </View>
                <Text style={[styles.lastMessage, isDark && { color: '#94A3B8' }]} numberOfLines={1}>
                    {item.lastMessage || 'No messages yet'}
                </Text>
                {item.description ? (
                    <Text style={[styles.description, isDark && { color: '#64748B' }]} numberOfLines={1}>
                        {item.description}
                    </Text>
                ) : null}
            </View>
            {/* Pin toggle button */}
            <TouchableOpacity
                style={[styles.pinButton, pinned && styles.pinButtonActive]}
                onPress={() => togglePin(item._id)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
                <Ionicons
                    name={pinned ? 'bookmark' : 'bookmark-outline'}
                    size={18}
                    color={pinned ? '#14b8a6' : (isDark ? '#4B5563' : '#CBD5E1')}
                />
            </TouchableOpacity>
        </TouchableOpacity>
    );
    };

    const renderNewsPortalItem = ({ item }: { item: NewsPortal }) => (
        <NewsPortalItemCard
            item={item}
            isDark={isDark}
            onPress={() => navigation.navigate('InAppBrowser', { url: item.url, title: item.banglaName })}
        />
    );

    return (
        <View style={[styles.container, isDark && { backgroundColor: '#0f172a' }]}>
            <StatusBar
                barStyle={isDark ? "light-content" : "dark-content"}
                backgroundColor={isDark ? "#0f172a" : "#FFFFFF"}
            />
            <CustomHeader title="Channels & News" />

            {/* Segmented Top Tabs */}
            <View style={[styles.tabBarContainer, isDark && { backgroundColor: '#0f172a', borderBottomColor: '#1e293b' }]}>
                <TouchableOpacity
                    style={[styles.tabItem, activeTab === 'channels' && styles.tabItemActive]}
                    onPress={() => setActiveTab('channels')}
                >
                    <Ionicons name="chatbubbles" size={18} color={activeTab === 'channels' ? '#3B82F6' : (isDark ? '#64748B' : '#9CA3AF')} />
                    <Text style={[styles.tabText, activeTab === 'channels' && styles.tabTextActive, isDark && activeTab !== 'channels' && { color: '#64748B' }]}>
                        Channels ⚡
                    </Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.tabItem, activeTab === 'news' && styles.tabItemActive]}
                    onPress={() => setActiveTab('news')}
                >
                    <Ionicons name="newspaper" size={18} color={activeTab === 'news' ? '#3B82F6' : (isDark ? '#64748B' : '#9CA3AF')} />
                    <Text style={[styles.tabText, activeTab === 'news' && styles.tabTextActive, isDark && activeTab !== 'news' && { color: '#64748B' }]}>
                        BD News Portals 📰
                    </Text>
                </TouchableOpacity>
            </View>

            {activeTab === 'channels' ? (
                <View style={[styles.header, isDark && { backgroundColor: '#0f172a', borderBottomWidth: 1, borderBottomColor: '#1e293b' }]}>
                    <View>
                        <Text style={[styles.headerSubtitle, isDark && { color: '#94A3B8' }]}>{channels.length} active communities</Text>
                    </View>
                    <TouchableOpacity
                        style={styles.createButton}
                        onPress={() => setCreateModalVisible(true)}
                    >
                        <Ionicons name="add" size={24} color="#FFFFFF" />
                        <Text style={styles.createButtonText}>Create</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                /* News Category Chips Header */
                <View style={[styles.newsFilterRow, isDark && { backgroundColor: '#0f172a' }]}>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                        {['All', 'Bangla', 'English', 'TV News', 'Online', 'Sports', 'Tech'].map(cat => (
                            <TouchableOpacity
                                key={cat}
                                style={[
                                    styles.filterChip,
                                    newsCategory === cat && styles.filterChipActive,
                                    isDark && newsCategory !== cat && { backgroundColor: '#1e293b', borderColor: '#334155' }
                                ]}
                                onPress={() => setNewsCategory(cat)}
                            >
                                <Text style={[
                                    styles.filterChipText,
                                    newsCategory === cat && styles.filterChipTextActive,
                                    isDark && newsCategory !== cat && { color: '#94A3B8' }
                                ]}>
                                    {cat}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </ScrollView>
                </View>
            )}

            <View style={[styles.searchSection, isDark && { backgroundColor: '#0f172a' }]}>
                <View style={[styles.searchBar, isDark && { backgroundColor: '#1e293b' }]}>
                    <Ionicons name="search-outline" size={20} color={isDark ? "#94A3B8" : "#9CA3AF"} />
                    <TextInput
                        style={[styles.searchInput, isDark && { color: '#F8FAFC' }]}
                        placeholder={activeTab === 'channels' ? "Search channels..." : "Search news portal..."}
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                        placeholderTextColor={isDark ? "#64748B" : "#9CA3AF"}
                    />
                </View>
            </View>

            {activeTab === 'news' ? (
                <FlatList
                    data={filteredNewsPortals}
                    keyExtractor={(item) => item.id}
                    renderItem={renderNewsPortalItem}
                    contentContainerStyle={styles.listContent}
                    onRefresh={refetchNews}
                    refreshing={newsLoading}
                    ListHeaderComponent={() => (
                        <View style={{ marginBottom: 18 }}>
                            {/* Built-in Top Newspaper: আমাদের নিউজ পেপার */}
                            <View style={{
                                backgroundColor: isDark ? '#0f172a' : '#F0FDFA',
                                borderWidth: 1.5,
                                borderColor: isDark ? '#134E4A' : '#99F6E4',
                                borderRadius: 18,
                                padding: 14,
                                marginBottom: 16,
                            }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                        <View style={{ backgroundColor: '#0D9488', padding: 7, borderRadius: 10 }}>
                                            <Ionicons name="newspaper" size={16} color="#FFF" />
                                        </View>
                                        <View>
                                            <Text style={{ fontSize: 16, fontWeight: '800', color: isDark ? '#F8FAFC' : '#0F172A' }}>
                                                আমাদের নিউজ পেপার
                                            </Text>
                                            <Text style={{ fontSize: 11, color: '#0D9488', fontWeight: '700' }}>
                                                FlyBook Built-in Newspaper
                                            </Text>
                                        </View>
                                    </View>
                                    <View style={{ backgroundColor: '#EF4444', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 }}>
                                        <Text style={{ color: '#FFF', fontSize: 10, fontWeight: '800' }}>LIVE</Text>
                                    </View>
                                </View>

                                {filteredBuiltInNews.length === 0 ? (
                                    <Text style={{ fontSize: 12, color: isDark ? '#94A3B8' : '#64748B', paddingVertical: 8 }}>
                                        নতুন কোনো সংবাদ এখনো প্রকাশিত হয়নি।
                                    </Text>
                                ) : (
                                    <View style={{ gap: 10 }}>
                                        {filteredBuiltInNews.map((art: any) => (
                                            <TouchableOpacity
                                                key={art._id}
                                                activeOpacity={0.8}
                                                onPress={() => setSelectedArticle(art)}
                                                style={{
                                                    flexDirection: 'row',
                                                    gap: 10,
                                                    backgroundColor: isDark ? '#1e293b' : '#FFFFFF',
                                                    borderRadius: 12,
                                                    padding: 10,
                                                    borderWidth: 1,
                                                    borderColor: isDark ? '#334155' : '#E2E8F0',
                                                }}
                                            >
                                                {art.image ? (
                                                    <Image source={{ uri: art.image }} style={{ width: 68, height: 68, borderRadius: 10 }} />
                                                ) : null}
                                                <View style={{ flex: 1, justifyContent: 'center' }}>
                                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                                                        <Text style={{ fontSize: 10, fontWeight: '800', color: '#0D9488' }}>
                                                            {art.category}
                                                        </Text>
                                                        {art.isFeatured && (
                                                            <Text style={{ fontSize: 10, fontWeight: '800', color: '#D97706' }}>★ Featured</Text>
                                                        )}
                                                    </View>
                                                    <Text style={{ fontSize: 14, fontWeight: '800', color: isDark ? '#F8FAFC' : '#0F172A' }} numberOfLines={2}>
                                                        {art.title}
                                                    </Text>
                                                    <Text style={{ fontSize: 11, color: '#64748B', marginTop: 2 }} numberOfLines={1}>
                                                        {art.summary || art.content}
                                                    </Text>
                                                </View>
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                )}
                            </View>

                            <Text style={[styles.sectionTitleMain, isDark && { color: '#94A3B8' }, { marginBottom: 8 }]}>
                                Popular News Portals
                            </Text>
                        </View>
                    )}
                />
            ) : (
                <FlatList
                    data={displayChannels}
                    keyExtractor={(item) => item._id}
                    renderItem={(props) => renderChannelItem(props)}
                    contentContainerStyle={styles.listContent}
                    ListHeaderComponent={() => (
                        <>
                            {/* ── Pinned Channels Section ── */}
                            {pinnedChannels.length > 0 && (
                                <View style={styles.matchedSection}>
                                    <View style={styles.sectionHeader}>
                                        <Ionicons name="bookmark" size={15} color={isDark ? '#14b8a6' : '#0D9488'} />
                                        <Text style={[styles.sectionTitle, { color: isDark ? '#14b8a6' : '#0D9488' }]}>Pinned Channels</Text>
                                    </View>
                                    {pinnedChannels.map(item => (
                                        <React.Fragment key={item._id}>
                                            {renderChannelItem({ item, isPinned: true })}
                                        </React.Fragment>
                                    ))}
                                </View>
                            )}

                            {/* ── Address Matched Channels ── */}
                            {matchedChannels.length > 0 && !searchQuery && (
                                <View style={styles.matchedSection}>
                                    <View style={styles.sectionHeader}>
                                        <Ionicons name="pin" size={16} color={isDark ? "#60A5FA" : "#3B82F6"} />
                                        <Text style={[styles.sectionTitle, isDark && { color: '#60A5FA' }]}>Address Matched Channels</Text>
                                    </View>
                                    {matchedChannels.map(item => (
                                        <React.Fragment key={item._id}>
                                            {renderChannelItem({ item, isMatched: true })}
                                        </React.Fragment>
                                    ))}
                                </View>
                            )}

                            {displayChannels.length > 0 && (
                                <Text style={[styles.sectionTitleMain, isDark && { color: '#64748B' }]}>All Channels</Text>
                            )}
                        </>
                    )}
                    ListEmptyComponent={
                        pinnedChannels.length === 0 && matchedChannels.length === 0 ? (
                            <View style={styles.emptyContainer}>
                                <Ionicons name="chatbubbles-outline" size={64} color={isDark ? "#334155" : "#D1D5DB"} />
                                <Text style={[styles.emptyText, isDark && { color: '#4B5563' }]}>No channels found</Text>
                            </View>
                        ) : null
                    }
                    onRefresh={refetch}
                    refreshing={isFetching}
                />
            )}

            {/* Built-in Newspaper Article Reader Modal */}
            <Modal
                visible={!!selectedArticle}
                animationType="slide"
                transparent={false}
                onRequestClose={() => setSelectedArticle(null)}
            >
                <View style={{ flex: 1, backgroundColor: isDark ? '#0f172a' : '#FFFFFF', paddingTop: 48 }}>
                    <View style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        paddingHorizontal: 16,
                        paddingBottom: 12,
                        borderBottomWidth: 1,
                        borderBottomColor: isDark ? '#1e293b' : '#E2E8F0',
                    }}>
                        <Text style={{ fontSize: 16, fontWeight: '800', color: '#0D9488' }}>আমাদের নিউজ পেপার</Text>
                        <TouchableOpacity onPress={() => setSelectedArticle(null)} style={{ padding: 6 }}>
                            <Ionicons name="close" size={24} color={isDark ? '#F8FAFC' : '#1E293B'} />
                        </TouchableOpacity>
                    </View>
                    <ScrollView contentContainerStyle={{ padding: 18 }}>
                        {selectedArticle?.image ? (
                            <Image
                                source={{ uri: selectedArticle.image }}
                                style={{ width: '100%', height: 210, borderRadius: 14, marginBottom: 14 }}
                            />
                        ) : null}
                        <Text style={{ fontSize: 12, fontWeight: '800', color: '#0D9488', marginBottom: 6 }}>
                            {selectedArticle?.category} • {selectedArticle?.createdAt ? new Date(selectedArticle.createdAt).toLocaleDateString() : ''}
                        </Text>
                        <Text style={{ fontSize: 21, fontWeight: '900', color: isDark ? '#F8FAFC' : '#0F172A', lineHeight: 28, marginBottom: 10 }}>
                            {selectedArticle?.title}
                        </Text>
                        <Text style={{ fontSize: 12, color: '#64748B', marginBottom: 16 }}>
                            By {selectedArticle?.authorName || 'FlyBook Desk'}
                        </Text>
                        <Text style={{ fontSize: 15, color: isDark ? '#CBD5E1' : '#334155', lineHeight: 24 }}>
                            {selectedArticle?.content}
                        </Text>
                    </ScrollView>
                </View>
            </Modal>

            {/* Create Channel Modal */}
            <Modal
                visible={isCreateModalVisible}
                animationType="slide"
                transparent={true}
                onRequestClose={() => setCreateModalVisible(false)}
            >
                <View style={[styles.modalOverlay, isDark && { backgroundColor: 'rgba(0,0,0,0.8)' }]}>
                    <View style={[styles.modalContent, isDark && { backgroundColor: '#1e293b' }]}>
                        <View style={styles.modalHeader}>
                            <Text style={[styles.modalTitle, isDark && { color: '#F8FAFC' }]}>Create New Channel</Text>
                            <TouchableOpacity onPress={() => setCreateModalVisible(false)}>
                                <Ionicons name="close" size={24} color={isDark ? "#94A3B8" : "#4B5563"} />
                            </TouchableOpacity>
                        </View>

                        <View style={styles.inputGroup}>
                            <Text style={[styles.label, isDark && { color: '#94A3B8' }]}>Channel Name *</Text>
                            <TextInput
                                style={[styles.input, isDark && styles.inputDark]}
                                value={newChannel.name}
                                onChangeText={(text) => setNewChannel({ ...newChannel, name: text })}
                                placeholder="e.g. Dhaka Enthusiasts"
                                placeholderTextColor={isDark ? "#64748B" : "#9CA3AF"}
                            />
                        </View>

                        <View style={styles.inputGroup}>
                            <Text style={[styles.label, isDark && { color: '#94A3B8' }]}>Description</Text>
                            <TextInput
                                style={[styles.input, styles.textArea, isDark && styles.inputDark]}
                                value={newChannel.description}
                                onChangeText={(text) => setNewChannel({ ...newChannel, description: text })}
                                placeholder="What is this channel about?"
                                placeholderTextColor={isDark ? "#64748B" : "#9CA3AF"}
                                multiline
                                numberOfLines={3}
                            />
                        </View>

                        <View style={styles.inputGroup}>
                            <Text style={[styles.label, isDark && { color: '#94A3B8' }]}>Channel Avatar</Text>
                            <View style={styles.avatarInputRow}>
                                <TextInput
                                    style={[styles.input, { flex: 1 }, isDark && styles.inputDark]}
                                    value={newChannel.avatar}
                                    onChangeText={(text) => setNewChannel({ ...newChannel, avatar: text })}
                                    placeholder="Enter or upload image"
                                    placeholderTextColor={isDark ? "#64748B" : "#9CA3AF"}
                                />
                                <TouchableOpacity
                                    style={[styles.uploadSmallBtn, isUploadingAvatar && styles.disabledButton]}
                                    onPress={handleAvatarUpload}
                                    disabled={isUploadingAvatar}
                                >
                                    {isUploadingAvatar ? (
                                        <ActivityIndicator size="small" color="#FFFFFF" />
                                    ) : (
                                        <Ionicons name="camera-outline" size={20} color="#FFFFFF" />
                                    )}
                                </TouchableOpacity>
                            </View>
                            {newChannel.avatar ? (
                                <View style={styles.previewContainer}>
                                    <Image source={{ uri: newChannel.avatar }} style={[styles.avatarPreview, isDark && { backgroundColor: '#0f172a' }]} />
                                    <TouchableOpacity
                                        style={styles.removePreview}
                                        onPress={() => setNewChannel(prev => ({ ...prev, avatar: '' }))}
                                    >
                                        <Ionicons name="close-circle" size={20} color="#EF4444" />
                                    </TouchableOpacity>
                                </View>
                            ) : null}
                        </View>

                        <TouchableOpacity
                            style={[styles.submitButton, isCreating && styles.disabledButton]}
                            onPress={handleCreateChannel}
                            disabled={isCreating}
                        >
                            {isCreating ? (
                                <ActivityIndicator color="#FFFFFF" />
                            ) : (
                                <Text style={styles.submitButtonText}>Create Channel</Text>
                            )}
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F9FAFB',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 15,
        backgroundColor: '#FFFFFF',
    },
    headerTitle: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#1F2937',
    },
    headerSubtitle: {
        fontSize: 14,
        color: '#6B7280',
        marginTop: 2,
    },
    createButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#3B82F6',
        paddingHorizontal: 15,
        paddingVertical: 8,
        borderRadius: 12,
        elevation: 2,
        shadowColor: '#3B82F6',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
    },
    createButtonText: {
        color: '#FFFFFF',
        fontWeight: 'bold',
        marginLeft: 4,
    },
    searchSection: {
        paddingHorizontal: 20,
        paddingBottom: 15,
        backgroundColor: '#FFFFFF',
    },
    searchBar: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F3F4F6',
        borderRadius: 12,
        paddingHorizontal: 12,
        height: 44,
    },
    searchInput: {
        flex: 1,
        marginLeft: 10,
        fontSize: 15,
        color: '#1F2937',
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    listContent: {
        paddingBottom: 30,
    },
    channelCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        padding: 15,
        marginHorizontal: 15,
        marginTop: 10,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: '#F3F4F6',
    },
    matchedCard: {
        borderColor: '#DBEAFE',
        backgroundColor: '#F0F9FF',
    },
    matchedCardDark: {
        borderColor: '#1e3a8a',
        backgroundColor: '#172554',
    },
    pinnedCard: {
        borderColor: '#99f6e4',
        backgroundColor: '#f0fdfa',
    },
    pinnedCardDark: {
        borderColor: '#134e4a',
        backgroundColor: '#042f2e',
    },
    avatarContainer: {
        position: 'relative',
    },
    avatar: {
        width: 56,
        height: 56,
        borderRadius: 18,
        backgroundColor: '#E5E7EB',
    },
    onlineBadge: {
        position: 'absolute',
        bottom: -2,
        right: -2,
        width: 14,
        height: 14,
        borderRadius: 7,
        backgroundColor: '#10B981',
        borderWidth: 2,
        borderColor: '#FFFFFF',
    },
    channelInfo: {
        flex: 1,
        marginLeft: 15,
    },
    channelHeader: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    channelName: {
        fontSize: 17,
        fontWeight: '700',
        color: '#1F2937',
        maxWidth: '70%',
    },
    locationBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#DBEAFE',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
        marginLeft: 8,
    },
    locationBadgeText: {
        fontSize: 10,
        fontWeight: '700',
        color: '#3B82F6',
        marginLeft: 2,
    },
    lastMessage: {
        fontSize: 14,
        color: '#6B7280',
        marginTop: 2,
    },
    description: {
        fontSize: 12,
        color: '#9CA3AF',
        marginTop: 4,
    },
    matchedSection: {
        marginBottom: 10,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 20,
        marginTop: 15,
        marginBottom: 5,
    },
    sectionTitle: {
        fontSize: 14,
        fontWeight: 'bold',
        color: '#3B82F6',
        marginLeft: 6,
        textTransform: 'uppercase',
    },
    sectionTitleMain: {
        fontSize: 14,
        fontWeight: 'bold',
        color: '#6B7280',
        paddingHorizontal: 20,
        marginTop: 20,
        marginBottom: 5,
        textTransform: 'uppercase',
    },
    divider: {
        height: 1,
        backgroundColor: '#E5E7EB',
        marginHorizontal: 20,
        marginTop: 20,
    },
    pinButton: {
        padding: 6,
        borderRadius: 8,
        marginLeft: 4,
    },
    pinButtonActive: {
        backgroundColor: 'rgba(20,184,166,0.1)',
    },
    emptyContainer: {
        alignItems: 'center',
        paddingTop: 60,
    },
    emptyText: {
        fontSize: 18,
        color: '#9CA3AF',
        marginTop: 15,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    modalContent: {
        backgroundColor: '#FFFFFF',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: 24,
        paddingBottom: 40,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#1F2937',
    },
    inputGroup: {
        marginBottom: 15,
    },
    label: {
        fontSize: 14,
        fontWeight: '600',
        color: '#4B5563',
        marginBottom: 6,
    },
    input: {
        backgroundColor: '#F9FAFB',
        borderWidth: 1,
        borderColor: '#E5E7EB',
        borderRadius: 12,
        paddingHorizontal: 15,
        height: 48,
        color: '#1F2937',
    },
    inputDark: {
        backgroundColor: '#0f172a',
        borderColor: '#334155',
        color: '#F8FAFC',
    },
    textArea: {
        height: 100,
        paddingTop: 12,
        textAlignVertical: 'top',
    },
    submitButton: {
        backgroundColor: '#3B82F6',
        height: 52,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 10,
    },
    submitButtonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: 'bold',
    },
    disabledButton: {
        opacity: 0.7,
    },
    avatarInputRow: {
        flexDirection: 'row',
        gap: 10,
    },
    uploadSmallBtn: {
        backgroundColor: '#3B82F6',
        width: 48,
        height: 48,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    previewContainer: {
        marginTop: 10,
        position: 'relative',
        width: 60,
        height: 60,
    },
    avatarPreview: {
        width: 60,
        height: 60,
        borderRadius: 12,
        backgroundColor: '#F3F4F6',
    },
    removePreview: {
        position: 'absolute',
        top: -5,
        right: -5,
        backgroundColor: '#FFFFFF',
        borderRadius: 10,
    },
    // Segmented Tabs Styles
    tabBarContainer: {
        flexDirection: 'row',
        backgroundColor: '#FFFFFF',
        paddingHorizontal: 12,
        paddingTop: 8,
        paddingBottom: 4,
        borderBottomWidth: 1,
        borderBottomColor: '#F3F4F6',
    },
    tabItem: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 10,
        borderRadius: 12,
        gap: 6,
    },
    tabItemActive: {
        backgroundColor: '#EFF6FF',
    },
    tabText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#9CA3AF',
    },
    tabTextActive: {
        color: '#3B82F6',
        fontWeight: '700',
    },
    // Filter Chips
    newsFilterRow: {
        flexDirection: 'row',
        paddingHorizontal: 16,
        paddingVertical: 10,
        gap: 8,
        backgroundColor: '#F9FAFB',
    },
    filterChip: {
        paddingHorizontal: 14,
        paddingVertical: 6,
        borderRadius: 20,
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#E5E7EB',
    },
    filterChipActive: {
        backgroundColor: '#3B82F6',
        borderColor: '#3B82F6',
    },
    filterChipText: {
        fontSize: 12,
        fontWeight: '600',
        color: '#6B7280',
    },
    filterChipTextActive: {
        color: '#FFFFFF',
    },
    // News Cards
    newsCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        borderRadius: 16,
        padding: 14,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: '#F3F4F6',
        elevation: 2,
    },
    newsLogoBox: {
        width: 50,
        height: 50,
        borderRadius: 12,
        backgroundColor: '#FFFFFF',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        padding: 4,
        elevation: 1,
    },
    newsLogo: {
        width: '100%',
        height: '100%',
    },
    fallbackIcon: {
        width: '100%',
        height: '100%',
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
    },
    fallbackIconText: {
        color: '#FFFFFF',
        fontSize: 18,
        fontWeight: 'bold',
    },
    newsInfo: {
        flex: 1,
        marginLeft: 12,
        marginRight: 8,
    },
    newsHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    newsBanglaName: {
        fontSize: 16,
        fontWeight: '700',
        color: '#1F2937',
    },
    newsEnglishName: {
        fontSize: 11,
        color: '#6B7280',
        fontWeight: '500',
        marginTop: 1,
    },
    categoryBadge: {
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 6,
    },
    categoryBadgeText: {
        fontSize: 10,
        fontWeight: '700',
    },
    newsTagline: {
        fontSize: 12,
        color: '#9CA3AF',
        marginTop: 2,
    },
    readBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 12,
        gap: 4,
    },
    readBtnText: {
        color: '#FFFFFF',
        fontSize: 12,
        fontWeight: '700',
    },
});

export default Channels;
