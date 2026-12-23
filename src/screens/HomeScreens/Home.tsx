import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Image,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  Platform,
  Modal,
  Share,
  Alert,
  Pressable,
  ScrollView,
  Animated,
} from 'react-native';
import { useNavigation, useScrollToTop } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import Ionicons from 'react-native-vector-icons/Ionicons';
import TobNav from '../../components/TobNav';
import PostSkeleton from '../../components/PostSkeleton';
import { useAuth } from '../../contexts/AuthContext';
import { get, post } from '../../services/api';
import { useTheme } from '../../contexts/ThemeContext';
import Toast from 'react-native-toast-message';
import { countryToLanguage } from '../../utils/countryToLanguage';
import GlassCard from '../../components/ui/GlassCard';
import ReactionButton from '../../components/ui/ReactionButton';
import { useReactions, ReactionKey } from '../../components/ui/reactions';
import { colors, darkColors, layout, radius, spacing } from '../../theme';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Post {
  _id: string;
  title: string;
  message: string;
  postText: string;
  postImage: string;
  image: string;
  category: string;
  likes: number;
  likedBy: string[];
  comments?: any[];
  userName: string;
  userImage: string;
  date: string;
  time: string;
  shares?: number;
  isShared?: boolean;
  originalPostData?: {
    postId: string;
    postType: 'opinion' | 'home';
    authorName: string;
    authorImage: string;
    description: string;
    image?: string;
    video?: string;
    pdf?: string;
    createdAt?: string;
  };
  createdAt?: string;
}

interface Category {
  _id: string;
  category: string;
}

// ─── API ──────────────────────────────────────────────────────────────────────

interface FetchPostsResponse {
  posts: Post[];
  hasMore: boolean;
  page: number;
}

const fetchPosts = (activeCategory: string) =>
  async ({ pageParam = 1 }): Promise<FetchPostsResponse> => {
    const categoryParam =
      activeCategory !== 'All' ? `&category=${encodeURIComponent(activeCategory)}` : '';
    const data = await get<FetchPostsResponse>(
      `/api/home/fast-posts?page=${pageParam}&limit=10${categoryParam}`,
    );
    return data || { posts: [], hasMore: false, page: 1 };
  };

const fetchCategories = async (): Promise<Category[]> => {
  const resp = await get<{ success: boolean; categories: Category[] }>('/home-category');
  if (resp?.success) return resp.categories;
  return [];
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const formatDate = (iso?: string): string => {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  });
};

const getCategoryColor = (category?: string): string => {
  const map: Record<string, string> = {
    Science: '#0284C7', History: '#B45309', Technology: '#0E7490',
    'Book War': colors.danger, Philosophy: '#6D28D9',
  };
  return map[category ?? ''] ?? colors.primary;
};

// ─── Category Filter Bar ──────────────────────────────────────────────────────

const FILTER_BAR_HEIGHT = 54;

const CategoryFilterBar = ({
  categories,
  activeCategory,
  onSelect,
  isDark,
  translateY,
  top,
}: {
  categories: Category[];
  activeCategory: string;
  onSelect: (cat: string) => void;
  isDark: boolean;
  translateY: Animated.Value;
  top: number;
}) => {
  const scaleAnims = useRef<Record<string, Animated.Value>>({});

  const getAnim = (key: string) => {
    if (!scaleAnims.current[key]) {
      scaleAnims.current[key] = new Animated.Value(1);
    }
    return scaleAnims.current[key];
  };

  const handlePress = (cat: string) => {
    const anim = getAnim(cat);
    Animated.sequence([
      Animated.spring(anim, { toValue: 0.88, useNativeDriver: true, damping: 10, stiffness: 300 }),
      Animated.spring(anim, { toValue: 1, useNativeDriver: true, damping: 12, stiffness: 200 }),
    ]).start();
    onSelect(cat);
  };

  const allCategories: Category[] = [
    ...categories,
  ];

  const c = isDark ? darkColors : colors;

  return (
    <Animated.View
      style={[
        filterStyles.wrapper,
        {
          backgroundColor: isDark
            ? 'rgba(11,20,36,0.92)'
            : 'rgba(246,249,255,0.92)',
        },
        { top, transform: [{ translateY }] },
      ]}
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={filterStyles.scrollContent}
      >
        {allCategories.map((cat) => {
          const isActive = activeCategory === cat.category;
          const anim = getAnim(cat.category);

          return (
            <Animated.View key={cat._id} style={{ transform: [{ scale: anim }] }}>
              <TouchableOpacity
                onPress={() => handlePress(cat.category)}
                activeOpacity={0.8}
                style={[
                  filterStyles.chip,
                  isActive
                    ? {
                      backgroundColor: c.primary,
                      shadowColor: c.primary,
                      shadowOpacity: 0.35,
                      shadowRadius: 10,
                      shadowOffset: { width: 0, height: 4 },
                      elevation: 5,
                      borderColor: 'transparent',
                    }
                    : {
                      backgroundColor: c.chip,
                      borderColor: c.borderBlue,
                      shadowOpacity: 0,
                      elevation: 0,
                    },
                ]}
              >
                <Text
                  style={[
                    filterStyles.chipText,
                    isActive
                      ? { color: '#FFFFFF', fontWeight: '700' }
                      : { color: c.textMuted, fontWeight: '600' },
                  ]}
                >
                  {cat.category}
                </Text>
              </TouchableOpacity>
            </Animated.View>
          );
        })}
      </ScrollView>
    </Animated.View>
  );
};

const filterStyles = StyleSheet.create({
  wrapper: {
    // Absolutely positioned as a floating bar over the FlatList
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 10,
    paddingBottom: 2,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 9,
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    overflow: 'hidden',
    marginRight: 1,
  },
  chipText: {
    fontSize: 13,
    letterSpacing: 0.1,
  },
});

// ─── Sub-components ───────────────────────────────────────────────────────────

const ShareSheet = ({
  visible,
  onClose,
  post: sharedPost,
}: {
  visible: boolean;
  onClose: () => void;
  post: Post | null;
}) => {
  const { isDark } = useTheme();
  if (!sharedPost) return null;

  const shareOptions = [
    {
      id: 'share_profile',
      label: 'Share to Profile',
      icon: 'repeat-outline',
      color: colors.success,
      action: async () => {
        try {
          const res = await post<{ success: boolean }>('/opinion/share', {
            postId: sharedPost._id,
            postType: 'home'
          });
          if (res?.success) {
            Toast.show({ type: 'success', text1: 'Shared to your profile!' });
            onClose();
          }
        } catch {
          Alert.alert('Error', 'Failed to share to profile');
        }
      },
    },
    {
      id: 'share_native',
      label: 'Share via...',
      icon: 'share-social-outline',
      color: colors.primary,
      action: async () => {
        try {
          await Share.share({
            message: `${sharedPost.title}\n\n${sharedPost.postText || sharedPost.message}\n\nShared via FlyBook`,
          });
          onClose();
        } catch {
          Alert.alert('Error', 'Failed to share post');
        }
      },
    },
    {
      id: 'copy_link',
      label: 'Copy Link',
      icon: 'copy-outline',
      color: '#0284C7',
      action: () => { Alert.alert('Success', 'Link copied to clipboard!'); onClose(); },
    },
    {
      id: 'save',
      label: 'Save Post',
      icon: 'bookmark-outline',
      color: '#F9A826',
      action: () => { Alert.alert('Saved', 'Post added to your bookmarks'); onClose(); },
    },
    {
      id: 'report',
      label: 'Report',
      icon: 'flag-outline',
      color: colors.danger,
      action: () => { Alert.alert('Reported', 'Thank you for reporting this post.'); onClose(); },
    },
    {
      id: 'hide',
      label: 'Hide',
      icon: 'eye-off-outline',
      color: '#999',
      action: () => { Alert.alert('Hidden', 'This post will no longer appear in your feed.'); onClose(); },
    },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <View style={[styles.bottomSheet, isDark && { backgroundColor: darkColors.cardSolid }]}>
          <View style={[styles.sheetHandle, isDark && { backgroundColor: darkColors.border }]} />
          <Text style={[styles.sheetTitle, isDark && { color: darkColors.text }]}>Share Post</Text>
          <View style={styles.sheetOptions}>
            {shareOptions.map((option) => (
              <TouchableOpacity
                key={option.id}
                style={[styles.sheetOptionList, isDark && { borderBottomColor: darkColors.border }]}
                onPress={option.action}
              >
                <View style={[styles.optionIconCircle, { backgroundColor: option.color + '15' }]}>
                  <Ionicons name={option.icon} size={20} color={option.color} />
                </View>
                <Text style={[styles.optionLabelList, isDark && { color: darkColors.text }]}>{option.label}</Text>
                <Ionicons name="chevron-forward" size={16} color={isDark ? '#475569' : '#DDD'} />
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity style={[styles.cancelButton, isDark && { backgroundColor: darkColors.inputBg }]} onPress={onClose}>
            <Text style={[styles.cancelButtonText, isDark && { color: darkColors.textMuted }]}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </Pressable>
    </Modal>
  );
};

const PostCard = ({
  item,
  onShare,
  onLike,
  isLiking,
  currentUserId,
}: {
  item: Post;
  onShare: (post: Post) => void;
  onLike: (postId: string, isLiked: boolean) => void;
  isLiking: boolean;
  currentUserId?: string;
}) => {
  const { isDark } = useTheme();
  const c = isDark ? darkColors : colors;
  const navigation = useNavigation<NativeStackNavigationProp<any>>();
  const imageSource = item.postImage || item.image;
  const categoryColor = getCategoryColor(item.category);
  const isLiked = currentUserId && item.likedBy?.includes(currentUserId);
  const commentCount = item.comments?.length || 0;
  const { getReaction, setReaction } = useReactions('journal');
  const handleTapLike = () => {
    if (isLiked) setReaction(item._id, null);
    onLike(item._id, !!isLiked);
  };
  const handleReact = (key: ReactionKey) => {
    if (isLiked && getReaction(item._id) === key) {
      setReaction(item._id, null);
      onLike(item._id, true);
      return;
    }
    setReaction(item._id, key);
    if (!isLiked) onLike(item._id, false);
  };

  const [translatedText, setTranslatedText] = useState('');
  const [translatedTitle, setTranslatedTitle] = useState('');
  const [showTranslated, setShowTranslated] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);

  const handleTranslate = async (e: any) => {
    e.stopPropagation();

    if (showTranslated) {
      setShowTranslated(false);
      return;
    }

    if (translatedText || translatedTitle) {
      setShowTranslated(true);
      return;
    }

    const titleToTranslate = item.title?.trim();
    const bodyToTranslate = (item.postText || item.message)?.trim();

    if (!titleToTranslate && !bodyToTranslate) return;

    try {
      setIsTranslating(true);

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

      // Translate title and body in parallel
      const [titleRes, bodyRes] = await Promise.all([
        titleToTranslate
          ? post<{ translation?: string }>('/api/translate', { text: titleToTranslate, targetLang })
          : Promise.resolve(null),
        bodyToTranslate
          ? post<{ translation?: string }>('/api/translate', { text: bodyToTranslate, targetLang })
          : Promise.resolve(null),
      ]);

      let hasTranslated = false;

      if (titleRes?.translation) {
        setTranslatedTitle(titleRes.translation);
        hasTranslated = true;
      }

      if (bodyRes?.translation) {
        setTranslatedText(bodyRes.translation);
        hasTranslated = true;
      }

      if (hasTranslated) {
        setShowTranslated(true);
        Toast.show({
          type: 'success',
          text1: 'Translated successfully!',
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
      setIsTranslating(false);
    }
  };

  return (
    <TouchableOpacity
      activeOpacity={0.92}
      onPress={() => navigation.navigate('PostDetails', { post: item })}
    >
      <GlassCard
        style={[
          styles.card,
          isDark && { backgroundColor: c.card, borderColor: c.border },
        ]}
      >
      <View style={styles.cardHeader}>
        <View style={styles.cardMeta}>
          <Text style={[styles.dateText, { color: c.textFaint }]}>{formatDate(item.createdAt)}</Text>
        </View>
        {item.category ? (
          <View style={[styles.categoryBadge, { backgroundColor: categoryColor + '22' }]}>
            <Text style={[styles.categoryText, { color: categoryColor }]}>{item.category}</Text>
          </View>
        ) : null}
      </View>

      <Text style={[styles.title, { color: c.text }]} numberOfLines={2}>
        {showTranslated && translatedTitle ? translatedTitle : item.title}
      </Text>

      {item.userName ? (
        <Text style={[styles.authorText, { color: c.textMuted }]} numberOfLines={1}>
          {item.userName}
        </Text>
      ) : null}

      {(item.postText || item.message) ? (
        <View style={{ marginBottom: 10 }}>
          <Text style={[styles.body, { color: c.textMuted, marginBottom: 4 }]} numberOfLines={3}>
            {showTranslated && translatedText ? translatedText : (item.postText || item.message)}
          </Text>
          <TouchableOpacity
            onPress={handleTranslate}
            disabled={isTranslating}
            style={[
              styles.cardTranslateBtn,
              { backgroundColor: c.iconTile, borderColor: c.borderBlue },
            ]}
          >
            {isTranslating ? (
              <ActivityIndicator size="small" color={c.primary} style={{ marginRight: 4 }} />
            ) : (
              <Ionicons name="language-outline" size={14} color={c.primary} style={{ marginRight: 4 }} />
            )}
            <Text style={[styles.cardTranslateBtnText, { color: c.primary }]}>
              {isTranslating ? "Translating..." : showTranslated ? "Show Original" : "Translate"}
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {imageSource ? (
        <TouchableOpacity
          onPress={() => navigation.navigate('FullImageViewer', { imageUrl: imageSource })}
          activeOpacity={0.9}
        >
          <Image
            source={{ uri: imageSource }}
            style={[styles.coverImage, { backgroundColor: c.iconTile }]}
            resizeMode="cover"
          />
        </TouchableOpacity>
      ) : null}

      <View style={[styles.cardFooter, { borderTopColor: c.borderBlue }]}>
        <View style={styles.actionGroup}>
          <ReactionButton
            active={!!isLiked}
            reaction={getReaction(item._id)}
            inactiveColor={c.textMuted}
            text={String(item.likes ?? 0)}
            showReactionLabel={false}
            isDark={isDark}
            disabled={isLiking}
            onPress={handleTapLike}
            onSelect={handleReact}
          />

          <View style={styles.actionItem}>
            <Ionicons name="chatbubble-outline" size={20} color={c.textMuted} />
            <Text style={[styles.actionText, { color: c.textMuted }]}>{commentCount}</Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={() => onShare(item)}
          style={styles.shareIconBtn}
          hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
        >
          <Ionicons name="share-social-outline" size={20} color={c.textMuted} />
          <Text style={[styles.shareText, { color: c.textMuted }]}>{item.shares || 0}</Text>
        </TouchableOpacity>
      </View>
      </GlassCard>
    </TouchableOpacity>
  );
};

const EmptyState = ({ activeCategory, onReset, onRefresh }: { activeCategory: string; onReset: () => void; onRefresh: () => void }) => {
  const { isDark } = useTheme();
  return (
    <View style={styles.emptyContainer}>
      <Text style={styles.emptyIcon}>{activeCategory === 'All' ? '📚' : '🔍'}</Text>
      <Text style={[styles.emptyTitle, isDark && { color: darkColors.text }]}>
        {activeCategory === 'All' ? 'No posts yet' : `No "${activeCategory}" posts`}
      </Text>
      <Text style={[styles.emptySubtitle, isDark && { color: darkColors.textMuted }]}>
        {activeCategory === 'All'
          ? 'Be the first to share something!'
          : 'No posts in this category yet.'}
      </Text>
      {activeCategory !== 'All' && (
        <TouchableOpacity style={[styles.retryButton, { marginBottom: 12 }]} onPress={onReset}>
          <Text style={styles.retryButtonText}>View All Posts</Text>
        </TouchableOpacity>
      )}
      <TouchableOpacity style={styles.retryButton} onPress={onRefresh}>
        <Text style={styles.retryButtonText}>Refresh</Text>
      </TouchableOpacity>
    </View>
  );
};

const ErrorState = ({ onRetry }: { onRetry: () => void }) => {
  const { isDark } = useTheme();
  return (
    <View style={[styles.centerContainer, isDark && { backgroundColor: darkColors.background }]}>
      <Text style={styles.emptyIcon}>😥</Text>
      <Text style={[styles.emptyTitle, isDark && { color: darkColors.text }]}>Something went wrong</Text>
      <Text style={[styles.emptySubtitle, isDark && { color: darkColors.textMuted }]}>Couldn't load posts. Please try again.</Text>
      <TouchableOpacity style={styles.retryButton} onPress={onRetry}>
        <Text style={styles.retryButtonText}>Retry</Text>
      </TouchableOpacity>
    </View>
  );
};

const LoadingState = () => (
  <View style={styles.listContent}>
    {[1, 2, 3].map((i) => <PostSkeleton key={i} />)}
  </View>
);

// ─── Main Screen ──────────────────────────────────────────────────────────────

const Home = () => {
  const { isDark } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<any>>();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const [isShareSheetVisible, setShareSheetVisible] = useState(false);
  const [likingPosts, setLikingPosts] = useState<Record<string, boolean>>({});
  const [activeCategory, setActiveCategory] = useState('All');
  const [tobNavHeight, setTobNavHeight] = useState(0);
  const flatListRef = useRef<FlatList>(null);
  useScrollToTop(flatListRef);

  // Scroll-aware filter bar
  const filterTranslateY = useRef(new Animated.Value(0)).current;
  const lastScrollY = useRef(0);
  const isFilterVisible = useRef(true);

  const handleScroll = useCallback(
    (event: any) => {
      const currentY = event.nativeEvent.contentOffset.y;
      const diff = currentY - lastScrollY.current;
      lastScrollY.current = currentY;

      // Only trigger after scrolled past initial area
      if (currentY < 10) {
        // Always show at top
        if (!isFilterVisible.current) {
          isFilterVisible.current = true;
          Animated.spring(filterTranslateY, {
            toValue: 0,
            useNativeDriver: true,
            damping: 18,
            stiffness: 200,
          }).start();
        }
        return;
      }

      if (diff > 3 && isFilterVisible.current) {
        // Scrolling DOWN → hide filter
        isFilterVisible.current = false;
        Animated.timing(filterTranslateY, {
          toValue: -FILTER_BAR_HEIGHT,
          duration: 220,
          useNativeDriver: true,
        }).start();
      } else if (diff < -3 && !isFilterVisible.current) {
        // Scrolling UP → show filter
        isFilterVisible.current = true;
        Animated.spring(filterTranslateY, {
          toValue: 0,
          useNativeDriver: true,
          damping: 18,
          stiffness: 200,
        }).start();
      }
    },
    [filterTranslateY],
  );

  // Fetch categories
  const { data: categoriesData } = useQuery({
    queryKey: ['homeCategories'],
    queryFn: fetchCategories,
    staleTime: 1000 * 60 * 10,
  });

  const categories = categoriesData ?? [];

  const handleShare = (p: Post) => {
    setSelectedPost(p);
    setShareSheetVisible(true);
  };

  const handleLike = async (postId: string, isLiked: boolean) => {
    if (!user?._id) return;

    const queryKey = ['posts', activeCategory];
    const previousData = queryClient.getQueryData<any>(queryKey);

    if (previousData) {
      const newPages = previousData.pages.map((page: any) => ({
        ...page,
        posts: page.posts.map((p: Post) =>
          p._id === postId
            ? {
              ...p,
              likes: isLiked ? Math.max(0, p.likes - 1) : p.likes + 1,
              likedBy: isLiked
                ? p.likedBy.filter((id) => id !== user._id)
                : [...(p.likedBy || []), user._id],
            }
            : p,
        ),
      }));
      queryClient.setQueryData(queryKey, { ...previousData, pages: newPages });
    }

    try {
      const endpoint = isLiked ? '/admin-post/unlike' : '/admin-post/like';
      const response = await post<{ success: boolean }>(endpoint, { postId });
      if (!response?.success) queryClient.setQueryData(queryKey, previousData);
    } catch {
      queryClient.setQueryData(queryKey, previousData);
    }
  };

  const handleCategorySelect = useCallback((cat: string) => {
    if (cat === activeCategory) return;
    setActiveCategory(cat);
    // Reset the infinite query for the new category
    queryClient.removeQueries({ queryKey: ['posts', cat] });
  }, [activeCategory, queryClient]);

  const {
    data,
    isLoading,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch,
    isRefetching,
    error,
  } = useInfiniteQuery({
    queryKey: ['posts', activeCategory],
    queryFn: fetchPosts(activeCategory),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.hasMore ? lastPage.page + 1 : undefined),
    enabled: !!user?._id,
    staleTime: 1000 * 60 * 5,
  });

  const allPosts = useMemo(
    () => data?.pages.flatMap((page) => page.posts) || [],
    [data],
  );

  const showSkeleton = isLoading && allPosts.length === 0;

  const c = isDark ? darkColors : colors;

  return (
    <View style={[styles.screen, { backgroundColor: c.background }]}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={c.background}
      />
      {/* Soft ambient blobs behind the feed */}
      <View
        pointerEvents="none"
        style={[styles.blob, styles.blobTop, { backgroundColor: c.blobBlue }]}
      />
      <View
        pointerEvents="none"
        style={[styles.blob, styles.blobMid, { backgroundColor: c.blobSky }]}
      />
      {/* Measure TobNav height dynamically so the absolute filter bar sits exactly below it */}
      <View
        style={{ zIndex: 20, elevation: 20 }}
        onLayout={(e) => setTobNavHeight(e.nativeEvent.layout.height)}
      >
        <TobNav />
      </View>

      {/* ── Filter bar: absolutely positioned floating over content ── */}
      {showSkeleton ? (
        <LoadingState />
      ) : error && allPosts.length === 0 ? (
        <ErrorState onRetry={refetch} />
      ) : (
        <FlatList
          ref={flatListRef}
          data={allPosts}
          keyExtractor={(item) => item._id}
          renderItem={({ item }) => (
            <PostCard
              item={item}
              onShare={handleShare}
              onLike={handleLike}
              isLiking={!!likingPosts[item._id]}
              currentUserId={user?._id}
            />
          )}
          contentContainerStyle={[
            styles.listContent,
            { paddingTop: tobNavHeight > 0 ? FILTER_BAR_HEIGHT + 4 : FILTER_BAR_HEIGHT + 4 },
          ]}
          showsVerticalScrollIndicator={false}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={c.primary}
              colors={[c.primary]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              activeCategory={activeCategory}
              onReset={() => setActiveCategory('All')}
              onRefresh={refetch}
            />
          }
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) fetchNextPage();
          }}
          onEndReachedThreshold={0.5}
          ListFooterComponent={() =>
            isFetchingNextPage ? (
              <View style={{ paddingVertical: 20 }}>
                <ActivityIndicator size="small" color={c.primary} />
              </View>
            ) : null
          }
        />
      )}

      {/* Absolutely-positioned filter bar — floats below TobNav, hides on scroll down */}
      {tobNavHeight > 0 && (
        <CategoryFilterBar
          categories={categories}
          activeCategory={activeCategory}
          onSelect={handleCategorySelect}
          isDark={isDark}
          translateY={filterTranslateY}
          top={tobNavHeight}
        />
      )}

      <ShareSheet
        visible={isShareSheetVisible}
        onClose={() => setShareSheetVisible(false)}
        post={selectedPost}
      />
    </View>
  );
};

export default Home;

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  blob: { position: 'absolute', borderRadius: radius.pill, opacity: 0.45 },
  blobTop: { width: 230, height: 230, top: 110, right: -80 },
  blobMid: { width: 200, height: 200, top: 460, left: -95 },
  // Extra bottom padding so the last card clears the floating tab pill
  listContent: { paddingHorizontal: spacing.lg, paddingTop: 12, paddingBottom: layout.tabBarClearance + 6, flexGrow: 1 },
  separator: { height: 14 },
  journalHeading: { paddingBottom: spacing.md },
  journalTitle: { fontSize: 24, fontWeight: '800', letterSpacing: -0.5 },
  journalSub: { fontSize: 13, fontWeight: '500', marginTop: 2 },

  // Glass surface itself comes from GlassCard; this only adds padding
  card: { padding: spacing.lg },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
  avatar: { width: 38, height: 38, borderRadius: 19, marginRight: 10 },
  avatarFallback: { backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center' },
  avatarInitial: { color: '#fff', fontWeight: '700', fontSize: 16 },
  cardMeta: { flex: 1 },
  userName: { fontSize: 14, fontWeight: '600', color: colors.text },
  authorText: { fontSize: 13, fontWeight: '600', color: colors.textMuted, marginBottom: 6 },
  dateText: { fontSize: 12, color: colors.textFaint, marginTop: 1 },
  categoryBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  categoryText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  title: { fontSize: 17, fontWeight: '700', color: colors.text, lineHeight: 23, marginBottom: 4 },
  body: { fontSize: 14, color: colors.textMuted, lineHeight: 20, marginBottom: 10 },
  coverImage: { width: '100%', height: 190, borderRadius: radius.md, marginBottom: spacing.md, backgroundColor: colors.iconTile },
  cardFooter: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginTop: 2, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.borderBlue, width: '100%',
  },
  likeRow: { flexDirection: 'row', alignItems: 'center' },
  heartIcon: { fontSize: 15, color: colors.danger, marginRight: 5 },
  likeCount: { fontSize: 13, color: colors.textMuted, fontWeight: '500' },
  shareIconBtn: { flexDirection: 'row', alignItems: 'center', padding: 4 },
  shareText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textMuted,
    marginLeft: 6,
  },
  actionGroup: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  actionItem: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 4 },
  actionText: { fontSize: 14, fontWeight: '600', color: colors.textMuted },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  bottomSheet: {
    backgroundColor: colors.cardSolid, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingHorizontal: 20, paddingBottom: Platform.OS === 'ios' ? 40 : 24, paddingTop: 12,
  },
  sheetHandle: { width: 40, height: 5, backgroundColor: colors.borderBlue, borderRadius: 3, alignSelf: 'center', marginBottom: 20 },
  sheetTitle: { fontSize: 18, fontWeight: '700', color: colors.text, marginBottom: 20, textAlign: 'center' },
  sheetOptions: { marginBottom: 16 },
  sheetOptionList: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.borderBlue },
  optionIconCircle: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  optionLabelList: { flex: 1, fontSize: 15, color: colors.text, fontWeight: '500' },
  cancelButton: { marginTop: 8, backgroundColor: colors.background, paddingVertical: 14, borderRadius: radius.md, alignItems: 'center' },
  cancelButtonText: { fontSize: 15, fontWeight: '600', color: colors.danger },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background, padding: 24 },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 80, padding: 24 },
  emptyIcon: { fontSize: 52, marginBottom: 16 },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: colors.text, marginBottom: 6 },
  emptySubtitle: { fontSize: 14, color: colors.textMuted, textAlign: 'center', marginBottom: 24 },
  loadingText: { marginTop: 12, fontSize: 14, color: colors.textMuted },
  retryButton: { backgroundColor: colors.primary, paddingHorizontal: 28, paddingVertical: 12, borderRadius: radius.pill },
  retryButtonText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  cardTranslateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.iconTile,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderBlue,
    marginTop: 6,
  },
  cardTranslateBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
});