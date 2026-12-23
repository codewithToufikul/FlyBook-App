import React, { useMemo, useState } from 'react';
import {
    View,
    Text,
    FlatList,
    Image,
    TouchableOpacity,
    StyleSheet,
    RefreshControl,
    ActivityIndicator,
    Linking,
    Share,
    Dimensions,
    Modal,
    Pressable,
    Alert,
    Platform,
    StatusBar,
    ScrollView,
} from 'react-native';
import { useNavigation, useScrollToTop } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { get, post, del } from '../../services/api';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Toast from 'react-native-toast-message';
import Clipboard from '@react-native-clipboard/clipboard';
import TobNav from '../../components/TobNav';
import PostSkeleton from '../../components/PostSkeleton';
import VideoPlayer from '../../components/VideoPlayer';
import { countryToLanguage } from '../../utils/countryToLanguage';
import { openPdfLink } from '../../utils/openLink';
import { colors, darkColors, layout, radius, spacing } from '../../theme';
import ReactionButton from '../../components/ui/ReactionButton';
import { useReactions, ReactionKey } from '../../components/ui/reactions';
import { opinionKeys } from '../../constants/queryKeys';

const { width } = Dimensions.get('window');

interface Post {
    _id: string;
    userId: string;
    userName: string;
    userProfileImage: string;
    description: string;
    image?: string;
    images?: string[];
    video?: string;
    pdf?: string;
    likes: number;
    likedBy: string[];
    comments?: any[];
    date: string;
    time: string;
    shares?: number;
    isShared?: boolean;
    channelId?: string;
    channelName?: string;
    originalPostData?: {
        postId: string;
        postType: 'opinion' | 'home';
        authorName: string;
        authorImage: string;
        description: string;
        image?: string;
        images?: string[];
        video?: string;
        pdf?: string;
        createdAt?: string;
    };
    createdAt?: string;
}

interface FetchOpinionPostsResponse {
    data: Post[];
    hasMore: boolean;
    page: number;
}

const fetchOpinionPosts = async ({ pageParam = 1 }): Promise<FetchOpinionPostsResponse> => {
    try {
        const response = await get<FetchOpinionPostsResponse>(`/api/opinion/fast-posts?page=${pageParam}&limit=10`);
        return response || { data: [], hasMore: false, page: 1 };
    } catch (error) {
        console.error('Error fetching posts:', error);
        return { data: [], hasMore: false, page: 1 };
    }
};

// ─── Share Bottom Sheet ──────────────────────────────────────────────────────
const ShareSheet = ({
    visible,
    onClose,
    post: postItem,
}: {
    visible: boolean;
    onClose: () => void;
    post: Post | null;
}) => {
    const { isDark } = useTheme();
    if (!postItem) return null;

    const options = [
        {
            id: 'profile',
            label: 'Share to Profile',
            icon: 'repeat',
            color: '#10b981',
            bg: 'rgba(16,185,129,0.12)',
            action: async () => {
                try {
                    const res = await post<{ success: boolean }>('/opinion/share', {
                        postId: postItem._id,
                        postType: 'opinion'
                    });
                    if (res?.success) {
                        Toast.show({ type: 'success', text1: 'Shared to your profile!' });
                        onClose();
                    }
                } catch { Alert.alert('Error', 'Failed to share to profile'); }
            },
        },
        {
            id: 'native',
            label: 'Share via...',
            icon: 'share-social',
            color: '#6366f1',
            bg: 'rgba(99,102,241,0.12)',
            action: async () => {
                try {
                    await Share.share({ message: `${postItem.userName}'s Opinion:\n${postItem.description}\n\n— Shared via FlyBook` });
                    onClose();
                } catch { Alert.alert('Error', 'Failed to share'); }
            },
        },
        {
            id: 'copy',
            label: 'Copy Link',
            icon: 'link',
            color: '#06b6d4',
            bg: 'rgba(6,182,212,0.12)',
            action: () => {
                Clipboard.setString(`https://flybook.app/opinion/${postItem._id}`);
                Toast.show({ type: 'success', text1: '✓ Link copied!' });
                onClose();
            },
        },
        {
            id: 'save',
            label: 'Save Post',
            icon: 'bookmark',
            color: '#f59e0b',
            bg: 'rgba(245,158,11,0.12)',
            action: () => { Alert.alert('Saved', 'Added to bookmarks'); onClose(); },
        },
        {
            id: 'report',
            label: 'Report Post',
            icon: 'flag',
            color: '#ef4444',
            bg: 'rgba(239,68,68,0.12)',
            action: () => { Alert.alert('Reported', 'Thank you for the report.'); onClose(); },
        },
    ];

    return (
        <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
            <Pressable style={ss.overlay} onPress={onClose}>
                <View style={[ss.sheet, isDark && ss.sheetDark]}>
                    <View style={[ss.pill, isDark && { backgroundColor: '#334155' }]} />
                    <Text style={[ss.sheetTitle, isDark && { color: '#f1f5f9' }]}>Share Opinion</Text>
                    {options.map(opt => (
                        <TouchableOpacity key={opt.id} style={[ss.optRow, isDark && { borderBottomColor: '#1e293b' }]} onPress={opt.action} activeOpacity={0.7}>
                            <View style={[ss.optIcon, { backgroundColor: opt.bg }]}>
                                <Ionicons name={opt.icon} size={20} color={opt.color} />
                            </View>
                            <Text style={[ss.optLabel, isDark && { color: '#cbd5e1' }]}>{opt.label}</Text>
                            <Ionicons name="chevron-forward" size={16} color={isDark ? '#475569' : '#cbd5e1'} />
                        </TouchableOpacity>
                    ))}
                    <TouchableOpacity style={[ss.cancelBtn, isDark && { backgroundColor: '#1e293b' }]} onPress={onClose}>
                        <Text style={ss.cancelText}>Cancel</Text>
                    </TouchableOpacity>
                </View>
            </Pressable>
        </Modal>
    );
};

const ss = StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
    sheet: { backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 22, paddingTop: 10, paddingBottom: Platform.OS === 'ios' ? 40 : 24 },
    sheetDark: { backgroundColor: '#0f172a' },
    pill: { width: 38, height: 4, borderRadius: 2, backgroundColor: '#e2e8f0', alignSelf: 'center', marginBottom: 20 },
    sheetTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a', marginBottom: 16, letterSpacing: -0.3 },
    optRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#f8fafc' },
    optIcon: { width: 42, height: 42, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginRight: 14 },
    optLabel: { flex: 1, fontSize: 15, fontWeight: '700', color: '#1e293b' },
    cancelBtn: { marginTop: 16, backgroundColor: '#f8fafc', paddingVertical: 15, borderRadius: 16, alignItems: 'center' },
    cancelText: { fontSize: 15, fontWeight: '800', color: '#ef4444' },
});

// ─── Main Component ──────────────────────────────────────────────────────────
const OpinionHome = () => {
    const navigation = useNavigation<NativeStackNavigationProp<any>>();
    const { user } = useAuth();
    const { isDark } = useTheme();
    const queryClient = useQueryClient();
    const [sharePost, setSharePost] = useState<Post | null>(null);
    const { getReaction, setReaction } = useReactions('opinion');

    const [translatedTexts, setTranslatedTexts] = useState<Record<string, string>>({});
    const [showTranslatedMap, setShowTranslatedMap] = useState<Record<string, boolean>>({});
    const [translatingMap, setTranslatingMap] = useState<Record<string, boolean>>({});

    const handleTranslate = async (
        postId: string,
        originalText: string
    ) => {

        if (showTranslatedMap[postId]) {
            setShowTranslatedMap(prev => ({
                ...prev,
                [postId]: false,
            }));

            return;
        }

        if (translatedTexts[postId]) {
            setShowTranslatedMap(prev => ({
                ...prev,
                [postId]: true,
            }));

            return;
        }

        try {
            setTranslatingMap(prev => ({
                ...prev,
                [postId]: true,
            }));

            // Detect current country
            const geoResponse = await fetch(
                'https://ipwho.is/'
            );

            if (!geoResponse.ok) {
                throw new Error(
                    'Failed to detect country'
                );
            }

            const geoData = await geoResponse.json();

            // Get target language
            const targetLang =
                countryToLanguage[
                geoData.country_code as keyof typeof countryToLanguage
                ] || 'en';

            console.log(
                targetLang,
                'targetLang'
            );

            // Translate API call
            const translateResponse =
                await post<{ translation?: string }>(
                    '/api/translate',
                    {
                        text: originalText,
                        targetLang,
                    }
                );

            if (translateResponse?.translation) {

                setTranslatedTexts(prev => ({
                    ...prev,
                    [postId]: translateResponse.translation || '',
                }));

                setShowTranslatedMap(prev => ({
                    ...prev,
                    [postId]: true,
                }));

                Toast.show({
                    type: 'success',
                    text1:
                        'Translated successfully!',
                });

            } else {
                Toast.show({
                    type: 'error',
                    text1: 'Translation failed',
                });
            }

        } catch (error) {
            console.error(
                'Translation error:',
                error
            );

            Toast.show({
                type: 'error',
                text1:
                    'Translation request failed',
            });

        } finally {
            setTranslatingMap(prev => ({
                ...prev,
                [postId]: false,
            }));
        }
    };

    const flatListRef = React.useRef<FlatList>(null);
    useScrollToTop(flatListRef);

    // Direction B theme tokens (Opinion is now the front of the app)
    const c = isDark ? darkColors : colors;
    const bg = c.background;
    const cardBg = c.card;
    const borderColor = c.borderBlue;
    const textPrimary = c.text;
    const textSecondary = c.textMuted;
    const textMuted = c.textFaint;
    const inputBg = c.inputBg;

    const { data, isLoading, isFetchingNextPage, hasNextPage, fetchNextPage, refetch, isRefetching } =
        useInfiniteQuery({
            queryKey: opinionKeys.feed,
            queryFn: fetchOpinionPosts,
            initialPageParam: 1,
            getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
            staleTime: 1000 * 60 * 5,
        });

    const allPosts = useMemo(() => {
        const posts = data?.pages.flatMap(p => p.data) || [];
        return [...posts].sort((a, b) => {
            const da = a.createdAt ? new Date(a.createdAt).getTime() : 0;
            const db = b.createdAt ? new Date(b.createdAt).getTime() : 0;
            return db - da;
        });
    }, [data]);

    const handleLike = async (postId: string, isLiked: boolean) => {
        if (!user?._id) return;
        const prev = queryClient.getQueryData<any>(opinionKeys.feed);
        if (prev) {
            const updated = { ...prev, pages: prev.pages.map((page: any) => ({ ...page, data: page.data.map((p: Post) => p._id !== postId ? p : { ...p, likes: isLiked ? Math.max(0, p.likes - 1) : p.likes + 1, likedBy: isLiked ? p.likedBy.filter(id => id !== user._id) : [...(p.likedBy || []), user._id] }) })) };
            queryClient.setQueryData(opinionKeys.feed, updated);
        }
        try {
            const res = await post<{ success: boolean }>(isLiked ? '/opinion/unlike' : '/opinion/like', { postId });
            if (!res?.success) queryClient.setQueryData(opinionKeys.feed, prev);
        } catch { queryClient.setQueryData(opinionKeys.feed, prev); }
    };

    // Tap: default like toggle (clears custom reaction when unliking).
    const handleTapLike = (postId: string, isLiked: boolean) => {
        if (isLiked) setReaction(postId, null);
        handleLike(postId, isLiked);
    };
    // Long-press pick: same reaction again removes it; new one likes if needed.
    const handleReact = (postId: string, isLiked: boolean, key: ReactionKey) => {
        if (isLiked && getReaction(postId) === key) {
            setReaction(postId, null);
            handleLike(postId, true);
            return;
        }
        setReaction(postId, key);
        if (!isLiked) handleLike(postId, false);
    };

    const fmtTime = (t: string) => t?.slice(0, -6) + t?.slice(-3);
    const truncate = (s: string, n = 220) => s?.length > n ? s.slice(0, n) + '…' : s;
    const openPdf = (url: string) => openPdfLink(url, isDark).catch(() => Toast.show({ type: 'error', text1: 'Cannot open PDF' }));
    const goProfile = (uid: string) => uid === user?._id ? navigation.navigate('Home', { screen: 'Profile' }) : navigation.navigate('UserProfile', { userId: uid });
    const goDetail = (p: Post) => navigation.navigate('OpinionDetails', { post: p });

    const navigateToOriginalPost = (originalData: any) => {
        if (!originalData) return;
        if (originalData.postType === 'home') {
            navigation.navigate('PostDetails', { post: { _id: originalData.postId } });
        } else {
            navigation.navigate('OpinionDetails', { post: { _id: originalData.postId } });
        }
    };

    const handleDeletePost = (postId: string) => {
        Alert.alert(
            'Delete Post',
            'Are you sure you want to delete this opinion post?',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            const res = await del<{ success: boolean }>(`/opinion/delete/${postId}`);
                            if (res?.success) {
                                // Remove from the feed cache right away, then
                                // invalidate so the next fetch is authoritative.
                                queryClient.setQueryData<any>(opinionKeys.feed, (prev: any) =>
                                    prev ? { ...prev, pages: prev.pages.map((page: any) => ({ ...page, data: page.data.filter((p: Post) => p._id !== postId) })) } : prev
                                );
                                queryClient.invalidateQueries({ queryKey: opinionKeys.feed });
                            }
                        } catch (err: any) {
                            Alert.alert('Error', err?.message || 'Failed to delete post');
                        }
                    },
                },
            ]
        );
    };

    const handlePostMenu = (p: Post) => {
        const isOwner = user?._id && (String(p.userId) === String(user._id) || user.role === 'admin');
        const options: any[] = [];
        if (isOwner) {
            options.push({
                text: 'Edit Post',
                onPress: () => navigation.navigate('EditOpinion', { post: p }),
            });
            options.push({
                text: 'Delete Post',
                style: 'destructive',
                onPress: () => handleDeletePost(p._id),
            });
        }
        options.push({
            text: 'Copy Link',
            onPress: () => {
                Clipboard.setString(`https://flybook.com.bd/opinion/${p._id}`);
                Toast.show({ type: 'success', text1: '✓ Link copied!' });
            },
        });
        options.push({ text: 'Cancel', style: 'cancel' });
        Alert.alert('Post Options', undefined, options);
    };

    const renderPost = ({ item: p }: { item: Post }) => {
        const liked = !!(user && p.likedBy?.includes(user._id));
        return (
            <View style={[styles.card, { backgroundColor: cardBg, borderColor }]}>
                {/* ── Author Row ── */}
                <View style={[styles.authorRow, { borderBottomColor: borderColor }]}>
                    <TouchableOpacity onPress={() => goProfile(p.userId)} activeOpacity={0.8}>
                        <View style={styles.avatarWrap}>
                            <Image source={{ uri: p.userProfileImage }} style={styles.avatar} />
                            <View style={styles.avatarRing} />
                        </View>
                    </TouchableOpacity>
                    <View style={{ flex: 1, marginLeft: 10 }}>
                        <TouchableOpacity onPress={() => goProfile(p.userId)}>
                            <Text style={[styles.authorName, { color: textPrimary }]}>{p.userName}</Text>
                        </TouchableOpacity>
                        <View style={styles.metaRow}>
                            <Ionicons name="earth-outline" size={11} color={textSecondary} />
                            <Text style={[styles.metaText, { color: textSecondary }]}>  {p.date}  ·  {fmtTime(p.time)}</Text>
                            {p.channelName ? (
                                <View style={styles.channelBadge}>
                                    <Ionicons name="megaphone-outline" size={10} color={isDark ? '#14b8a6' : '#1450B4'} />
                                    <Text style={[styles.channelBadgeText, { color: isDark ? '#38BDF8' : '#1450B4' }]}>
                                        {'  #' + p.channelName}
                                    </Text>
                                </View>
                            ) : null}
                        </View>
                    </View>
                    <TouchableOpacity style={[styles.moreBtn, { backgroundColor: inputBg }]} onPress={() => handlePostMenu(p)}>
                        <Ionicons name="ellipsis-horizontal" size={18} color={textSecondary} />
                    </TouchableOpacity>
                </View>

                {/* ── Body ── */}
                <TouchableOpacity onPress={() => goDetail(p)} activeOpacity={0.9} style={styles.bodyPad}>
                    {p.isShared && <Text style={[styles.sharedText, { color: textSecondary }]}><Ionicons name="repeat" size={14} /> Shared a post</Text>}
                    <Text style={[styles.bodyText, { color: isDark ? '#cbd5e1' : '#334155' }]}>
                        {truncate(showTranslatedMap[p._id] && translatedTexts[p._id] ? translatedTexts[p._id] : p.description)}
                    </Text>
                    {p.description?.length > 220 && (
                        <Text style={[styles.seeMore, { color: c.primary }]}>See more</Text>
                    )}

                    {p.description ? (
                        <TouchableOpacity
                            onPress={(e) => {
                                e.stopPropagation();
                                handleTranslate(p._id, p.description!);
                            }}
                            disabled={translatingMap[p._id]}
                            style={[
                                styles.cardTranslateBtn,
                                isDark && { backgroundColor: c.iconTile, borderColor: c.borderBlue }
                            ]}
                        >
                            {translatingMap[p._id] ? (
                                <ActivityIndicator size="small" color="#1450B4" style={{ marginRight: 4 }} />
                            ) : (
                                <Ionicons name="language-outline" size={14} color="#1450B4" style={{ marginRight: 4 }} />
                            )}
                            <Text style={styles.cardTranslateBtnText}>
                                {translatingMap[p._id] ? "Translating..." : showTranslatedMap[p._id] ? "Show Original" : "Translate"}
                            </Text>
                        </TouchableOpacity>
                    ) : null}
                </TouchableOpacity>

                {/* ── Original Post Content (if Shared) ── */}
                {p.isShared && p.originalPostData && (
                    <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => navigateToOriginalPost(p.originalPostData)}
                        style={[styles.originalPostContainer, { borderColor, backgroundColor: inputBg }]}
                    >
                        <View style={styles.originalAuthorRow}>
                            <Image source={{ uri: p.originalPostData.authorImage }} style={styles.originalAvatar} />
                            <View>
                                <Text style={[styles.originalAuthorName, { color: textPrimary }]}>{p.originalPostData.authorName}</Text>
                                <Text style={[styles.originalMetaText, { color: textSecondary }]}>{p.originalPostData.createdAt ? new Date(p.originalPostData.createdAt).toLocaleDateString() : ''}</Text>
                            </View>
                        </View>
                        <Text style={[styles.originalBodyText, { color: isDark ? '#cbd5e1' : '#334155' }]} numberOfLines={3}>
                            {p.originalPostData.description}
                        </Text>
                        {/* Shared Post Multiple Images */}
                        {p.originalPostData.images && p.originalPostData.images.length > 1 ? (
                            <View style={[styles.originalPostImg, { overflow: 'hidden' }]}>
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} pagingEnabled>
                                    {p.originalPostData.images.map((img, idx) => (
                                        <View key={idx}>
                                            <Image source={{ uri: img }} style={styles.originalPostImg} resizeMode="cover" />
                                            <View style={styles.imgBadge}>
                                                <Text style={styles.imgBadgeText}>{idx + 1}/{p.originalPostData?.images?.length}</Text>
                                            </View>
                                        </View>
                                    ))}
                                </ScrollView>
                            </View>
                        ) : (p.originalPostData.images && p.originalPostData.images[0]) || p.originalPostData.image ? (
                            <Image source={{ uri: (p.originalPostData.images && p.originalPostData.images[0]) || p.originalPostData.image }} style={styles.originalPostImg} resizeMode="cover" />
                        ) : null}
                        {p.originalPostData.video && (
                            <View style={styles.originalVideoHint}>
                                <Ionicons name="play-circle" size={20} color={textSecondary} />
                                <Text style={{ color: textSecondary, fontSize: 12 }}>Contains video</Text>
                            </View>
                        )}
                    </TouchableOpacity>
                )}

                {/* ── PDF ── */}
                {p.pdf && (
                    <TouchableOpacity onPress={() => openPdf(p.pdf!)} style={[styles.pdfRow, { backgroundColor: inputBg, borderColor }]} activeOpacity={0.8}>
                        <View style={[styles.pdfIconBox, { backgroundColor: c.danger }]}>
                            <Ionicons name="document-text" size={20} color="#fff" />
                        </View>
                        <View style={{ flex: 1, marginLeft: 10 }}>
                            <Text style={[styles.pdfTitle, { color: textPrimary }]}>Opinion Document</Text>
                            <Text style={[styles.pdfSub, { color: textSecondary }]}>Tap to view PDF</Text>
                        </View>
                        <Ionicons name="open-outline" size={18} color={textMuted} />
                    </TouchableOpacity>
                )}

                {/* ── Multiple Images ── */}
                {p.images && p.images.length > 1 ? (
                    <View style={styles.multiImgWrap}>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} pagingEnabled>
                            {p.images.map((img, idx) => (
                                <TouchableOpacity key={idx} onPress={() => goDetail(p)} activeOpacity={0.95}>
                                    <Image source={{ uri: img }} style={styles.multiPostImg} resizeMode="cover" />
                                    <View style={styles.imgBadge}>
                                        <Text style={styles.imgBadgeText}>{idx + 1}/{p.images?.length}</Text>
                                    </View>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                    </View>
                ) : (p.images && p.images.length === 1) || p.image ? (
                    <TouchableOpacity onPress={() => goDetail(p)} activeOpacity={0.95} style={styles.imgWrap}>
                        <Image source={{ uri: (p.images && p.images[0]) || p.image }} style={styles.postImg} resizeMode="cover" />
                    </TouchableOpacity>
                ) : null}

                {/* ── Video ── */}
                {p.video && (
                    <View style={styles.videoWrap}>
                        {/* Label */}
                        <View style={styles.videoLabelRow}>
                            <View style={[styles.videoLabelDot, { backgroundColor: c.danger }]} />
                            <Text style={[styles.videoLabelText, { color: textSecondary }]}>Video</Text>
                        </View>
                        <VideoPlayer
                            uri={p.video}
                            height={230}
                            borderRadius={radius.md}
                            autoPlay={false}
                            onFullscreen={() => goDetail(p)}
                        />
                    </View>
                )}

                {/* ── Stat Bar ── */}
                <View style={[styles.statBar, { borderTopColor: borderColor }]}>
                    <View style={styles.statLeft}>
                        <View style={[styles.statHeart, { backgroundColor: c.danger }]}>
                            <Ionicons name="heart" size={11} color="#fff" />
                        </View>
                        <Text style={[styles.statCount, { color: textSecondary }]}>{p.likes}</Text>
                    </View>
                    <View style={styles.statRight}>
                        <Text style={[styles.statCount, { color: textSecondary }]}>{p.comments?.length || 0} comments</Text>
                        <View style={[styles.statDot, { backgroundColor: textMuted }]} />
                        <Text style={[styles.statCount, { color: textSecondary }]}>{p.shares || 0} shares</Text>
                    </View>
                </View>

                {/* ── Actions ── */}
                <View style={[styles.actionBar, { borderTopColor: borderColor }]}>
                    <ReactionButton
                        style={{ flex: 1 }}
                        active={liked}
                        reaction={getReaction(p._id)}
                        inactiveColor={textSecondary}
                        text="Like"
                        isDark={isDark}
                        onPress={() => handleTapLike(p._id, liked)}
                        onSelect={(key) => handleReact(p._id, liked, key)}
                    />

                    <View style={[styles.actionDiv, { backgroundColor: borderColor }]} />

                    <TouchableOpacity style={styles.actionBtn} onPress={() => goDetail(p)} activeOpacity={0.7}>
                        <Ionicons name="chatbubble-outline" size={19} color={textSecondary} />
                        <Text style={[styles.actionLabel, { color: textSecondary }]}>Comment</Text>
                    </TouchableOpacity>

                    <View style={[styles.actionDiv, { backgroundColor: borderColor }]} />

                    <TouchableOpacity style={styles.actionBtn} onPress={() => setSharePost(p)} activeOpacity={0.7}>
                        <Ionicons name="arrow-redo-outline" size={20} color={textSecondary} />
                        <Text style={[styles.actionLabel, { color: textSecondary }]}>Share</Text>
                    </TouchableOpacity>
                </View>

                {/* ── Comment Preview (latest 2, from post data) ── */}
                {p.comments && p.comments.length > 0 && (
                    <View style={[styles.commentPreviewWrap, { borderTopColor: borderColor }]}>
                        {p.comments.slice(0, 2).map((cm: any, i: number) => (
                            <TouchableOpacity
                                key={cm._id || cm.id || i}
                                onPress={() => goDetail(p)}
                                style={styles.commentPreview}
                                activeOpacity={0.8}
                            >
                                <Image
                                    source={{ uri: cm.userProfileImage || cm.profileImage || 'https://via.placeholder.com/28' }}
                                    style={styles.commentAvatar}
                                />
                                <View style={[styles.commentBubble, { backgroundColor: inputBg }]}>
                                    <Text style={[styles.commentAuthor, { color: textPrimary }]} numberOfLines={1}>
                                        {cm.userName || cm.name || 'FlyBook user'}
                                    </Text>
                                    <Text style={[styles.commentBody, { color: isDark ? '#a9bcd4' : '#3D4E66' }]} numberOfLines={2}>
                                        {cm.comment || cm.text || ''}
                                    </Text>
                                </View>
                            </TouchableOpacity>
                        ))}
                        {p.comments.length > 2 && (
                            <TouchableOpacity onPress={() => goDetail(p)} activeOpacity={0.7} style={styles.viewAllComments}>
                                <Text style={[styles.viewAllCommentsText, { color: c.primary }]}>
                                    View all {p.comments.length} comments
                                </Text>
                                <Ionicons name="chevron-forward" size={14} color={c.primary} />
                            </TouchableOpacity>
                        )}
                    </View>
                )}
            </View>
        );
    };

    return (
        <View style={[styles.root, { backgroundColor: bg }]}>
            <StatusBar
                barStyle={isDark ? 'light-content' : 'dark-content'}
                backgroundColor="transparent"
                translucent
            />
            {/* Soft ambient blobs behind the glass feed */}
            <View pointerEvents="none" style={[styles.blob, styles.blobTop, { backgroundColor: c.blobBlue }]} />
            <View pointerEvents="none" style={[styles.blob, styles.blobMid, { backgroundColor: c.blobSky }]} />
            <TobNav />

            <FlatList
                ref={flatListRef}
                data={allPosts}
                keyExtractor={item => item._id}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingTop: spacing.sm, paddingBottom: layout.tabBarClearance + 6 }}
                refreshControl={
                    <RefreshControl
                        refreshing={isRefetching}
                        onRefresh={refetch}
                        tintColor={c.primary}
                        colors={[c.primary]}
                    />
                }
                ListHeaderComponent={
                    <>
                        {/* ── Create Post Card ── */}
                        <View style={[styles.createCard, { backgroundColor: cardBg, borderColor }]}>
                            <View style={styles.createRow}>
                                <View style={styles.avatarWrap}>
                                    <Image
                                        source={{ uri: user?.profileImage || 'https://via.placeholder.com/44' }}
                                        style={styles.avatar}
                                    />
                                    <View style={styles.onlineDot} />
                                </View>
                                <TouchableOpacity
                                    style={[styles.createInput, { backgroundColor: inputBg }]}
                                    onPress={() => navigation.navigate('CreateOpinion')}
                                    activeOpacity={0.7}
                                >
                                    <Text style={[styles.createPlaceholder, { color: textSecondary }]}>
                                        Share your opinion..
                                    </Text>
                                </TouchableOpacity>
                            </View>

                            <View style={[styles.createActions, { borderTopColor: borderColor }]}>
                                {[
                                    { icon: 'videocam', label: 'Video', color: '#f43f5e' },
                                    { icon: 'image', label: 'Photo', color: '#10b981' },
                                    { icon: 'document-text', label: 'PDF', color: '#f59e0b' },
                                ].map((item, idx, arr) => (
                                    <React.Fragment key={item.icon}>
                                        <TouchableOpacity
                                            style={styles.createActionBtn}
                                            onPress={() => navigation.navigate('CreateOpinion')}
                                            activeOpacity={0.7}
                                        >
                                            <View style={[styles.createActionIcon, { backgroundColor: item.color + '18' }]}>
                                                <Ionicons name={item.icon} size={18} color={item.color} />
                                            </View>
                                            <Text style={[styles.createActionLabel, { color: textSecondary }]}>{item.label}</Text>
                                        </TouchableOpacity>
                                        {idx < arr.length - 1 && <View style={[styles.createDiv, { backgroundColor: borderColor }]} />}
                                    </React.Fragment>
                                ))}
                            </View>
                        </View>

                        {/* ── Skeleton ── */}
                        {isLoading && allPosts.length === 0 && (
                            <View style={{ paddingHorizontal: 12, paddingTop: 8 }}>
                                {[1, 2, 3].map(i => <PostSkeleton key={i} />)}
                            </View>
                        )}
                    </>
                }
                renderItem={renderPost}
                onEndReached={() => { if (hasNextPage && !isFetchingNextPage) fetchNextPage(); }}
                onEndReachedThreshold={0.6}
                ListFooterComponent={() =>
                    isFetchingNextPage ? (
                        <View style={{ paddingVertical: 24 }}>
                            <ActivityIndicator size="small" color={c.primary} />
                        </View>
                    ) : null
                }
                ListEmptyComponent={
                    !isLoading ? (
                        <View style={styles.empty}>
                            <View style={[styles.emptyIconBox, { backgroundColor: c.iconTile }]}>
                                <Ionicons name="chatbubbles-outline" size={44} color={c.primary} />
                            </View>
                            <Text style={[styles.emptyTitle, { color: textPrimary }]}>No opinions yet</Text>
                            <Text style={[styles.emptySub, { color: textSecondary }]}>Be the first to share your thoughts!</Text>
                            <TouchableOpacity onPress={() => navigation.navigate('CreateOpinion')} activeOpacity={0.8}>
                                <View style={[styles.emptyBtn, { backgroundColor: c.primary }]}>
                                    <Ionicons name="add" size={18} color="#fff" />
                                    <Text style={styles.emptyBtnText}>Create Opinion</Text>
                                </View>
                            </TouchableOpacity>
                        </View>
                    ) : null
                }
            />

            <ShareSheet visible={!!sharePost} onClose={() => setSharePost(null)} post={sharePost} />
        </View>
    );
};

// ─── Styles ──────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
    root: { flex: 1 },
    blob: { position: 'absolute', borderRadius: radius.pill, opacity: 0.5 },
    blobTop: { width: 230, height: 230, top: 120, right: -85 },
    blobMid: { width: 200, height: 200, top: 480, left: -95 },
    feedHeading: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.md },
    feedTitle: { fontSize: 24, fontWeight: '800', letterSpacing: -0.5 },
    feedSub: { fontSize: 13, fontWeight: '500', marginTop: 2 },
    // Create Card
    createCard: {
        marginHorizontal: 12,
        marginBottom: 12,
        borderRadius: 20,
        borderWidth: 1,
        overflow: 'hidden',
        shadowColor: '#1450B4',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.06,
        shadowRadius: 12,
        elevation: 0, // translucent glass + elevation = white box on Android
    },
    createRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 12,
        gap: 10,
    },
    createInput: {
        flex: 1,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 24,
    },
    createPlaceholder: {
        fontSize: 14,
        fontWeight: '600',
    },
    createActions: {
        flexDirection: 'row',
        borderTopWidth: 1,
        paddingVertical: 8,
    },
    createActionBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 6,
        gap: 6,
    },
    createActionIcon: {
        width: 32,
        height: 32,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
    },
    createActionLabel: {
        fontSize: 13,
        fontWeight: '700',
    },
    createDiv: {
        width: 1,
        height: 28,
        alignSelf: 'center',
    },
    // Post Card
    card: {
        marginHorizontal: 12,
        marginBottom: 14,
        borderRadius: 20,
        borderWidth: 1,
        overflow: 'hidden',
        shadowColor: '#1450B4',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.07,
        shadowRadius: 14,
        elevation: 0, // translucent glass + elevation = white box on Android
    },
    authorRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingTop: 13,
        paddingBottom: 4,
    },
    avatarWrap: {
        position: 'relative',
    },
    avatar: {
        width: 44,
        height: 44,
        borderRadius: 22,
    },
    avatarRing: {
        position: 'absolute',
        inset: -2,
        borderRadius: 24,
        borderWidth: 2,
        borderColor: '#38BDF8',
        opacity: 0.9,
    },
    onlineDot: {
        position: 'absolute',
        bottom: 1,
        right: 1,
        width: 13,
        height: 13,
        borderRadius: 6.5,
        backgroundColor: '#22c55e',
        borderWidth: 2,
        borderColor: '#fff',
    },
    authorName: {
        fontSize: 15.5,
        fontWeight: '700',
        letterSpacing: -0.3,
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 2,
    },
    metaText: {
        fontSize: 11.5,
        fontWeight: '500',
    },
    channelBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(20,80,180,0.10)',
        borderRadius: 6,
        paddingHorizontal: 5,
        paddingVertical: 2,
        marginLeft: 6,
    },
    channelBadgeText: {
        fontSize: 10.5,
        fontWeight: '700',
    },
    moreBtn: {
        width: 34,
        height: 34,
        borderRadius: 17,
        justifyContent: 'center',
        alignItems: 'center',
    },
    bodyPad: {
        paddingHorizontal: 14,
        paddingTop: 6,
        paddingBottom: 12,
    },
    bodyText: {
        fontSize: 15,
        lineHeight: 23,
        fontWeight: '400',
    },
    seeMore: {
        fontSize: 13,
        fontWeight: '700',
        marginTop: 6,
    },
    pdfRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginHorizontal: 14,
        marginBottom: 12,
        padding: 12,
        borderRadius: 14,
        borderWidth: 1,
    },
    pdfIconBox: {
        width: 44,
        height: 44,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    pdfTitle: {
        fontSize: 13,
        fontWeight: '800',
    },
    pdfSub: {
        fontSize: 11,
        fontWeight: '600',
        marginTop: 1,
    },
    imgWrap: {
        position: 'relative',
        overflow: 'hidden',
        marginHorizontal: 14,
        marginBottom: 12,
        borderRadius: radius.md,
    },
    postImg: { width: '100%', height: 280 },
    multiImgWrap: {
        width: width - 52,
        height: 280,
        overflow: 'hidden',
        marginHorizontal: 14,
        marginBottom: 12,
        borderRadius: radius.md,
    },
    multiPostImg: { width: width - 52, height: 280 },
    imgBadge: {
        position: 'absolute',
        top: 12,
        right: 12,
        backgroundColor: 'rgba(0,0,0,0.6)',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 12,
    },
    imgBadgeText: {
        color: '#fff',
        fontSize: 11,
        fontWeight: '800',
    },
    videoWrap: {
        overflow: 'hidden',
        marginHorizontal: 14,
        marginBottom: 12,
        borderRadius: radius.md,
    },
    videoLabelRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingHorizontal: 2,
        paddingTop: 2,
        paddingBottom: 8,
    },
    videoLabelDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    videoLabelText: {
        fontSize: 12,
        fontWeight: '700',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },

    statBar: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderTopWidth: 1,
    },
    statLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    statHeart: {
        width: 20,
        height: 20,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
    },
    statRight: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    statCount: {
        fontSize: 12,
        fontWeight: '700',
    },
    statDot: {
        width: 3,
        height: 3,
        borderRadius: 1.5,
    },
    actionBar: {
        flexDirection: 'row',
        alignItems: 'center',
        borderTopWidth: 1,
    },
    actionBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 10,
        marginVertical: 4,
        marginHorizontal: 4,
        borderRadius: radius.pill,
        gap: 6,
    },
    actionBtnLiked: {
        backgroundColor: 'rgba(244,63,94,0.10)',
    },
    actionDiv: {
        width: 1,
        height: 22,
    },
    actionLabel: {
        fontSize: 13,
        fontWeight: '700',
    },
    commentPreviewWrap: {
        borderTopWidth: 1,
        paddingHorizontal: 14,
        paddingTop: 10,
        paddingBottom: 12,
        gap: 8,
    },
    commentPreview: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 8,
    },
    viewAllComments: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 2,
        paddingLeft: 36,
        paddingTop: 2,
    },
    viewAllCommentsText: {
        fontSize: 12.5,
        fontWeight: '700',
    },
    commentAvatar: {
        width: 28,
        height: 28,
        borderRadius: 14,
        marginTop: 2,
    },
    commentBubble: {
        flex: 1,
        paddingHorizontal: 11,
        paddingVertical: 8,
        borderRadius: 14,
        borderTopLeftRadius: 4,
    },
    commentAuthor: {
        fontSize: 12.5,
        fontWeight: '700',
        marginBottom: 1,
    },
    commentBody: {
        fontSize: 13,
        fontWeight: '400',
        lineHeight: 18,
    },
    sharedText: {
        fontSize: 13,
        fontWeight: '700',
        marginBottom: 8,
        flexDirection: 'row',
        alignItems: 'center',
    },
    originalPostContainer: {
        marginHorizontal: 14,
        marginBottom: 14,
        padding: 12,
        borderRadius: 16,
        borderWidth: 1,
    },
    originalAuthorRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginBottom: 8,
    },
    originalAvatar: {
        width: 32,
        height: 32,
        borderRadius: 16,
    },
    originalAuthorName: {
        fontSize: 13,
        fontWeight: '700',
    },
    originalMetaText: {
        fontSize: 10,
    },
    originalBodyText: {
        fontSize: 14,
        lineHeight: 20,
        marginBottom: 8,
    },
    originalPostImg: {
        width: '100%',
        height: 180,
        borderRadius: 12,
    },
    originalVideoHint: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingTop: 4,
    },
    // Empty
    empty: {
        alignItems: 'center',
        paddingTop: 80,
        paddingHorizontal: 40,
        gap: 12,
    },
    emptyIconBox: {
        width: 110,
        height: 110,
        borderRadius: 55,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 8,
    },
    emptyTitle: {
        fontSize: 20,
        fontWeight: '900',
        letterSpacing: -0.5,
    },
    emptySub: {
        fontSize: 14,
        fontWeight: '500',
        textAlign: 'center',
        lineHeight: 20,
        marginBottom: 8,
    },
    emptyBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingVertical: 13,
        paddingHorizontal: 28,
        borderRadius: 24,
        marginTop: 4,
    },
    emptyBtnText: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '800',
    },
    cardTranslateBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        backgroundColor: '#E4EDFB',
        paddingVertical: 5,
        paddingHorizontal: 10,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: 'rgba(20,80,180,0.14)',
        marginTop: 8,
    },
    cardTranslateBtnText: {
        fontSize: 12,
        fontWeight: '700',
        color: '#1450B4',
    },
});

export default OpinionHome;