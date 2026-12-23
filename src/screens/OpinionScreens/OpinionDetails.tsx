import React, { useState, useEffect, useRef } from 'react';
import {
    View,
    Text,
    ScrollView,
    Image,
    TouchableOpacity,
    StyleSheet,
    TextInput,
    ActivityIndicator,
    Dimensions,
    KeyboardAvoidingView,
    Keyboard,
    Platform,
    Share,
    Linking,
    Modal,
    Pressable,
    Alert,
    StatusBar,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { layout, lightColors, darkColors, shadow } from '../../theme';
import ReactionButton from '../../components/ui/ReactionButton';
import { useReactions, ReactionKey } from '../../components/ui/reactions';
import { get, post } from '../../services/api';
import Toast from 'react-native-toast-message';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import VideoPlayer from '../../components/VideoPlayer';
import DeviceInfo from 'react-native-device-info';
import { countryToLanguage } from '../../utils/countryToLanguage';
import { openLink, openPdfLink } from '../../utils/openLink';
import ParsedText from 'react-native-parsed-text';
import { opinionKeys } from '../../constants/queryKeys';

const { width } = Dimensions.get('window');

const formatTimeAgo = (date: string | Date | undefined) => {
    if (!date) return '';
    const now = new Date();
    const then = new Date(date);
    const diffInSeconds = Math.floor((now.getTime() - then.getTime()) / 1000);
    if (diffInSeconds < 60) return 'Just now';
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
    if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
    if (diffInSeconds < 2592000) return `${Math.floor(diffInSeconds / 86400)}d ago`;
    return then.toLocaleDateString();
};

interface Comment {
    userId: string;
    userName: string;
    userProfileImage?: string;
    comment: string;
    timestamp?: string;
    createdAt?: string;
}

interface Post {
    _id: string;
    userId: string;
    userName?: string;
    userProfileImage?: string;
    description?: string;
    postText?: string;
    image?: string;
    images?: string[];
    imageUrl?: string;
    video?: string;
    pdf?: string;
    likes: number;
    likedBy: string[];
    comments?: Comment[];
    date?: string;
    time?: string;
    createdAt?: string;
    channelId?: string;
    channelName?: string;
}

const ShareSheet = ({
    visible,
    onClose,
    post: postItem
}: {
    visible: boolean;
    onClose: () => void;
    post: Post | null;
}) => {
    const { isDark } = useTheme();
    if (!postItem) return null;

    const shareOptions = [
        {
            id: 'share_native',
            label: 'Share via...',
            icon: 'share-social',
            color: '#6366f1',
            action: async () => {
                try {
                    await Share.share({
                        message: `${postItem.userName || 'Someone'}'s Opinion: ${postItem.description || postItem.postText || ''}\n\nShared via FlyBook`,
                    });
                    onClose();
                } catch (error) {
                    Alert.alert('Error', 'Failed to share post');
                }
            },
        },
        {
            id: 'copy_link',
            label: 'Copy Link',
            icon: 'copy',
            color: '#06b6d4',
            action: () => {
                Alert.alert('Success', 'Link copied to clipboard!');
                onClose();
            },
        },
        {
            id: 'save',
            label: 'Save Post',
            icon: 'bookmark',
            color: '#f59e0b',
            action: () => {
                Alert.alert('Saved', 'Post added to your bookmarks');
                onClose();
            },
        },
        {
            id: 'report',
            label: 'Report',
            icon: 'flag',
            color: '#ef4444',
            action: () => {
                Alert.alert('Reported', 'Thank you for reporting this post.');
                onClose();
            },
        },
        {
            id: 'block',
            label: 'Block User',
            icon: 'ban',
            color: '#ef4444',
            action: () => {
                Alert.alert('Block User', 'Are you sure you want to block this user?', [
                    { text: 'Cancel', style: 'cancel' },
                    {
                        text: 'Block',
                        style: 'destructive',
                        onPress: () => {
                            Alert.alert('User Blocked', 'You will no longer see content from this user.');
                            onClose();
                        }
                    }
                ]);
            },
        },
    ];

    return (
        <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
            <Pressable style={styles.modalOverlay} onPress={onClose}>
                <View style={[styles.bottomSheet, isDark && { backgroundColor: '#131F33' }]}>
                    <View style={[styles.sheetHandle, isDark && { backgroundColor: '#22334F' }]} />
                    <Text style={[styles.sheetTitle, isDark && { color: '#F2F6FC' }]}>Share Opinion</Text>
                    <View style={styles.sheetOptions}>
                        {shareOptions.map((option) => (
                            <TouchableOpacity
                                key={option.id}
                                style={[styles.sheetOptionList, isDark && { borderBottomColor: '#22334F' }]}
                                onPress={option.action}
                            >
                                <View style={[styles.optionIconCircle, { backgroundColor: option.color + '15' }]}>
                                    <Ionicons name={option.icon} size={20} color={option.color} />
                                </View>
                                <Text style={[styles.optionLabelList, isDark && { color: '#C7D5EA' }]}>{option.label}</Text>
                                <Ionicons name="chevron-forward" size={16} color={isDark ? '#64748F' : '#DDD'} />
                            </TouchableOpacity>
                        ))}
                    </View>
                    <TouchableOpacity
                        style={[styles.cancelButton, isDark && { backgroundColor: '#22334F' }]}
                        onPress={onClose}
                    >
                        <Text style={styles.cancelButtonText}>Cancel</Text>
                    </TouchableOpacity>
                </View>
            </Pressable>
        </Modal>
    );
};

const OpinionDetails = () => {
    const insets = useSafeAreaInsets();
    const route = useRoute();
    const navigation = useNavigation();
    const { user } = useAuth();
    const { isDark } = useTheme();
    const { post: initialPost, postId: passedPostId } = route.params as { post?: Post, postId?: string };

    const queryClient = useQueryClient();
    const {
        data: postData = initialPost || null,
        isLoading,
    } = useQuery<Post | null>({
        queryKey: opinionKeys.details(initialPost?._id || passedPostId),
        queryFn: async () => {
            const id = initialPost?._id || passedPostId;
            if (!id) return null;
            const response = await get<{ success: boolean; data: Post }>(`/opinion/posts/${id}`);
            return response?.success ? response.data : (initialPost || null);
        },
        initialData: initialPost || undefined,
        initialDataUpdatedAt: 0, // Forces an immediate fetch to grab the missing video
        enabled: !!(initialPost?._id || passedPostId),
    });

    const [commentText, setCommentText] = useState('');
    const [isSubmittingComment, setIsSubmittingComment] = useState(false);

    // Floating tab pill overlays the bottom of the screen: lift the comment
    // bar above it, but drop the lift while the keyboard is open so the bar
    // sits right on top of the keyboard instead of floating above it.
    const [keyboardVisible, setKeyboardVisible] = useState(false);
    useEffect(() => {
        const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
        const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
        const showSub = Keyboard.addListener(showEvent, () => setKeyboardVisible(true));
        const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardVisible(false));
        return () => { showSub.remove(); hideSub.remove(); };
    }, []);
    const [isLiking, setIsLiking] = useState(false);
    const [isShareSheetVisible, setShareSheetVisible] = useState(false);

    const [translatedText, setTranslatedText] = useState('');
    const [showTranslated, setShowTranslated] = useState(false);
    const [isTranslating, setIsTranslating] = useState(false);

    const handleTranslate = async () => {
        if (!postData) return;

        if (showTranslated) {
            setShowTranslated(false);
            return;
        }

        if (translatedText) {
            setShowTranslated(true);
            return;
        }

        const originalText =
            postData.description || postData.postText;

        if (!originalText) return;

        try {
            setIsTranslating(true);

            const geoResponse = await fetch('https://ipwho.is/');

            const data = await geoResponse.json();

            const targetLang =
                countryToLanguage[
                data.country_code as keyof typeof countryToLanguage
                ] || 'en';

            console.log(targetLang);

            const translateResponse =
                await post<{ translation?: string }>(
                    '/api/translate',
                    {
                        text: originalText,
                        targetLang,
                    }
                );

            if (translateResponse?.translation) {
                setTranslatedText(
                    translateResponse.translation
                );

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
                text1: 'Translation request failed',
            });

        } finally {
            setIsTranslating(false);
        }
    };

    const handleLike = async () => {
        if (!user || isLiking || !postData) return;

        const isLiked = postData.likedBy?.includes(user._id);
        const queryKey = opinionKeys.details(postData._id);
        const previousPostData = queryClient.getQueryData<Post>(queryKey);

        queryClient.setQueryData<Post | null>(queryKey, (prev) => {
            if (!prev) return prev;
            const newLikedBy = isLiked
                ? (prev.likedBy || []).filter(id => id !== user._id)
                : [...(prev.likedBy || []), user._id];
            return { ...prev, likes: isLiked ? Math.max(0, prev.likes - 1) : prev.likes + 1, likedBy: newLikedBy };
        });

        try {
            setIsLiking(true);
            const endpoint = isLiked ? '/opinion/unlike' : '/opinion/like';
            const response = await post<{ success: boolean }>(endpoint, { postId: postData._id });
            if (!response?.success) {
                queryClient.setQueryData(queryKey, previousPostData);
                Toast.show({ type: 'error', text1: 'Action failed' });
            } else {
                // Keep the feed card's like count in sync.
                queryClient.invalidateQueries({ queryKey: opinionKeys.feed });
            }
        } catch (error) {
            console.error('Like error:', error);
            queryClient.setQueryData(queryKey, previousPostData);
        } finally {
            setIsLiking(false);
        }
    };

    const handleComment = async () => {
        if (!commentText.trim() || !user || !postData) return;
        try {
            setIsSubmittingComment(true);
            const response = await post<{ success: boolean; comment: Comment }>(
                '/opinion/comment',
                { postId: postData._id, comment: commentText.trim() }
            );
            if (response?.success) {
                setCommentText('');
                queryClient.invalidateQueries({ queryKey: opinionKeys.details(postData._id) });
                // Feed shows comment preview/count, so refresh it too.
                queryClient.invalidateQueries({ queryKey: opinionKeys.feed });
                Toast.show({ type: 'success', text1: 'Comment added' });
            }
        } catch (error) {
            console.error('Comment error:', error);
        } finally {
            setIsSubmittingComment(false);
        }
    };

    const handlePdfView = (pdfUrl: string) => {
        openPdfLink(pdfUrl, isDark).catch(() => {
            Toast.show({ type: 'error', text1: 'Could not open PDF' });
        });
    };

    const isLiked = user && postData?.likedBy?.includes(user._id);

    const c = isDark ? darkColors : lightColors;
    const { getReaction, setReaction } = useReactions('opinion');
    const inputRef = useRef<TextInput>(null);

    // Tap: default like toggle (clears custom reaction when unliking).
    const handleTapLike = () => {
        if (!postData) return;
        if (isLiked) setReaction(postData._id, null);
        handleLike();
    };
    // Long-press pick: same reaction again removes it; new one likes if needed.
    const handleReact = (key: ReactionKey) => {
        if (!postData) return;
        if (isLiked && getReaction(postData._id) === key) {
            setReaction(postData._id, null);
            handleLike();
            return;
        }
        setReaction(postData._id, key);
        if (!isLiked) handleLike();
    };

    const postText = postData
        ? (showTranslated && translatedText ? translatedText : (postData.description || postData.postText || ''))
        : '';
    const mediaHeight = Math.round(Math.min(360, (width - 56) * 0.86));

    const goAuthor = (uid?: string) => {
        if (!uid) return;
        if (uid !== user?._id) {
            (navigation as any).push('UserProfile', { userId: uid });
        } else {
            (navigation as any).navigate('Home', { screen: 'Profile' });
        }
    };

    return (
        <View style={[styles.container, { paddingTop: insets.top, backgroundColor: c.background }]}>
            <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor="transparent" translucent />
            <View style={[styles.blob, styles.blobTop, { backgroundColor: c.blobSky }]} />
            <View style={[styles.blob, styles.blobLeft, { backgroundColor: c.blobBlue }]} />

            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.7}>
                    <View style={[styles.navIconCircle, { backgroundColor: c.card, borderColor: c.borderBlue }]}>
                        <Ionicons name="arrow-back" size={19} color={c.text} />
                    </View>
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: c.text }]} numberOfLines={1}>Opinion</Text>
                <TouchableOpacity onPress={() => setShareSheetVisible(true)} activeOpacity={0.7}>
                    <View style={[styles.navIconCircle, { backgroundColor: c.card, borderColor: c.borderBlue }]}>
                        <Ionicons name="share-social-outline" size={18} color={c.text} />
                    </View>
                </TouchableOpacity>
            </View>

            {isLoading && !postData ? (
                <View style={styles.loaderContainer}>
                    <ActivityIndicator size="large" color={c.primary} />
                </View>
            ) : !postData ? (
                <View style={styles.loaderContainer}>
                    <View style={[styles.emptyIconCircle, { backgroundColor: c.iconTile }]}>
                        <Ionicons name="alert-circle-outline" size={30} color={c.textFaint} />
                    </View>
                    <Text style={[styles.emptyTitle, { color: c.text }]}>Opinion not found</Text>
                    <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.8}
                        style={[styles.goBackBtn, { backgroundColor: c.primary }]}>
                        <Text style={styles.goBackBtnText}>Go Back</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 20}
                    style={{ flex: 1 }}
                >
                    <ScrollView
                        showsVerticalScrollIndicator={false}
                        style={styles.scrollView}
                        contentContainerStyle={styles.scrollContent}
                        keyboardShouldPersistTaps="handled"
                    >
                        {/* ── Post: one glass card ── */}
                        <View style={[styles.postCard, { backgroundColor: c.card, borderColor: c.borderBlue }, shadow.card]}>
                            {/* Author */}
                            <TouchableOpacity style={styles.authorRow} onPress={() => goAuthor(postData.userId)} activeOpacity={0.7}>
                                <Image
                                    source={{ uri: postData.userProfileImage || 'https://via.placeholder.com/48' }}
                                    style={[styles.userImage, { borderColor: c.sky }]}
                                />
                                <View style={styles.userInfo}>
                                    <Text style={[styles.userName, { color: c.text }]} numberOfLines={1}>
                                        {postData.userName || 'FlyBook User'}
                                    </Text>
                                    <View style={styles.metaRow}>
                                        <Ionicons name="globe-outline" size={12} color={c.textFaint} />
                                        <Text style={[styles.postMeta, { color: c.textMuted }]} numberOfLines={1}>
                                            {postData.date || formatTimeAgo(postData.createdAt)}
                                            {postData.time ? ` • ${postData.time}` : ''}
                                        </Text>
                                        {postData.channelName ? (
                                            <View style={[styles.channelBadge, { backgroundColor: c.iconTile }]}>
                                                <Ionicons name="megaphone-outline" size={10} color={c.primary} />
                                                <Text style={[styles.channelBadgeText, { color: c.primary }]}>
                                                    {' #' + postData.channelName}
                                                </Text>
                                            </View>
                                        ) : null}
                                    </View>
                                </View>
                                <View style={[styles.followBadge, { backgroundColor: c.iconTile }]}>
                                    <Ionicons name="person-add-outline" size={15} color={c.primary} />
                                </View>
                            </TouchableOpacity>

                            {/* Text */}
                            {postText ? (
                                <>
                                    <ParsedText
                                        style={[styles.description, { color: c.text }]}
                                        parse={[{
                                            type: 'url',
                                            style: { color: c.primary, textDecorationLine: 'underline' },
                                            onPress: (url: string) => openLink(url, isDark),
                                        }]}
                                    >
                                        {postText}
                                    </ParsedText>
                                    <TouchableOpacity
                                        onPress={handleTranslate}
                                        disabled={isTranslating}
                                        activeOpacity={0.7}
                                        style={[styles.translateButton, { backgroundColor: c.chip, borderColor: c.borderBlue }]}
                                    >
                                        {isTranslating ? (
                                            <ActivityIndicator size="small" color={c.primary} />
                                        ) : (
                                            <Ionicons name="language-outline" size={14} color={c.primary} />
                                        )}
                                        <Text style={[styles.translateButtonText, { color: c.primary }]}>
                                            {isTranslating ? "Translating..." : showTranslated ? "Show Original" : "Translate"}
                                        </Text>
                                    </TouchableOpacity>
                                </>
                            ) : null}

                            {/* PDF */}
                            {postData.pdf ? (
                                <TouchableOpacity
                                    onPress={() => handlePdfView(postData.pdf!)}
                                    activeOpacity={0.8}
                                    style={[styles.pdfCard, { backgroundColor: c.chip, borderColor: c.borderBlue }]}
                                >
                                    <View style={[styles.pdfIconContainer, { backgroundColor: c.dangerTint }]}>
                                        <Ionicons name="document-text" size={22} color="#EF4444" />
                                    </View>
                                    <View style={styles.pdfInfo}>
                                        <Text style={[styles.pdfTitle, { color: c.text }]} numberOfLines={1}>Attached PDF Document</Text>
                                        <Text style={[styles.pdfSubtitle, { color: c.textMuted }]}>Tap to view</Text>
                                    </View>
                                    <Ionicons name="chevron-forward" size={18} color={c.textFaint} />
                                </TouchableOpacity>
                            ) : null}

                            {/* Images */}
                            {postData.images && postData.images.length > 1 ? (
                                <View style={styles.mediaWrap}>
                                    <ScrollView horizontal showsHorizontalScrollIndicator={false} pagingEnabled>
                                        {postData.images.map((img, idx) => (
                                            <TouchableOpacity
                                                key={idx}
                                                onPress={() => (navigation as any).navigate('FullImageViewer', { imageUrl: img })}
                                                activeOpacity={0.9}
                                                style={[styles.multiImageItemWrap, { height: mediaHeight }]}
                                            >
                                                <Image source={{ uri: img }} style={[styles.postImage, { height: mediaHeight, backgroundColor: c.iconTile }]} resizeMode="cover" />
                                                <View style={styles.imageBadge}>
                                                    <Text style={styles.imageBadgeText}>{idx + 1}/{postData.images?.length}</Text>
                                                </View>
                                            </TouchableOpacity>
                                        ))}
                                    </ScrollView>
                                </View>
                            ) : (postData.images && postData.images.length === 1) || postData.image || postData.imageUrl ? (
                                <TouchableOpacity
                                    onPress={() => (navigation as any).navigate('FullImageViewer', { imageUrl: (postData.images && postData.images[0]) || postData.image || postData.imageUrl })}
                                    activeOpacity={0.9}
                                    style={styles.mediaWrap}
                                >
                                    <Image
                                        source={{ uri: (postData.images && postData.images[0]) || postData.image || postData.imageUrl }}
                                        style={[styles.postImage, { height: mediaHeight, backgroundColor: c.iconTile }]}
                                        resizeMode="cover"
                                    />
                                </TouchableOpacity>
                            ) : null}

                            {/* Video */}
                            {postData.video ? (
                                <View style={styles.videoSection}>
                                    <View style={styles.videoHeader}>
                                        <View style={styles.videoBadgeDot} />
                                        <Text style={styles.videoBadgeText}>VIDEO</Text>
                                        <View style={styles.videoHeaderSpacer} />
                                        <View style={[styles.hdBadge, { backgroundColor: c.dangerTint }]}>
                                            <Text style={styles.hdText}>HD</Text>
                                        </View>
                                    </View>
                                    <View style={styles.videoPlayerWrap}>
                                        <VideoPlayer uri={postData.video} height={320} borderRadius={16} autoPlay={false} />
                                    </View>
                                </View>
                            ) : null}

                            {/* Stats + actions, one block */}
                            <View style={[styles.statsRow, { borderTopColor: c.borderBlue }]}>
                                <Ionicons name="heart" size={14} color="#F43F5E" />
                                <Text style={[styles.statText, { color: c.textMuted }]}>
                                    {postData.likes || 0} {postData.likes === 1 ? 'like' : 'likes'}
                                </Text>
                                <View style={[styles.statDot, { backgroundColor: c.textFaint }]} />
                                <Ionicons name="chatbubble" size={13} color={c.primary} />
                                <Text style={[styles.statText, { color: c.textMuted }]}>
                                    {postData.comments?.length || 0} {postData.comments?.length === 1 ? 'comment' : 'comments'}
                                </Text>
                            </View>

                            <View style={[styles.actionRow, { borderTopColor: c.borderBlue }]}>
                                <ReactionButton
                                    style={{ flex: 1 }}
                                    active={!!isLiked}
                                    reaction={getReaction(postData._id)}
                                    inactiveColor={c.textMuted}
                                    text="Like"
                                    isDark={isDark}
                                    onPress={handleTapLike}
                                    onSelect={handleReact}
                                />
                                <View style={[styles.actionDivider, { backgroundColor: c.borderBlue }]} />
                                <TouchableOpacity style={styles.actionButton} onPress={() => inputRef.current?.focus()} activeOpacity={0.7}>
                                    <Ionicons name="chatbubble-outline" size={19} color={c.textMuted} />
                                    <Text style={[styles.actionText, { color: c.textMuted }]}>Comment</Text>
                                </TouchableOpacity>
                                <View style={[styles.actionDivider, { backgroundColor: c.borderBlue }]} />
                                <TouchableOpacity style={styles.actionButton} onPress={() => setShareSheetVisible(true)} activeOpacity={0.7}>
                                    <Ionicons name="share-social-outline" size={19} color={c.textMuted} />
                                    <Text style={[styles.actionText, { color: c.textMuted }]}>Share</Text>
                                </TouchableOpacity>
                            </View>
                        </View>

                        {/* ── Comments ── */}
                        <View style={styles.commentsHeaderRow}>
                            <Text style={[styles.commentsHeader, { color: c.text }]}>Comments</Text>
                            <View style={[styles.commentCountBadge, { backgroundColor: c.iconTile }]}>
                                <Text style={[styles.commentCountText, { color: c.primary }]}>
                                    {postData.comments?.length || 0}
                                </Text>
                            </View>
                        </View>

                        {postData.comments && postData.comments.length > 0 ? (
                            postData.comments.map((item, index) => (
                                <View key={index} style={styles.commentItem}>
                                    <TouchableOpacity onPress={() => goAuthor(item.userId)} activeOpacity={0.7}>
                                        <Image
                                            source={{ uri: item.userProfileImage || 'https://via.placeholder.com/36' }}
                                            style={[styles.commentUserImage, { borderColor: c.borderBlue }]}
                                        />
                                    </TouchableOpacity>
                                    <View style={styles.commentContent}>
                                        <View style={[styles.commentBubble, { backgroundColor: c.card, borderColor: c.borderBlue }]}>
                                            <TouchableOpacity onPress={() => goAuthor(item.userId)} activeOpacity={0.7}>
                                                <Text style={[styles.commentUserName, { color: c.text }]} numberOfLines={1}>
                                                    {item.userName}
                                                </Text>
                                            </TouchableOpacity>
                                            <Text style={[styles.commentText, { color: c.text }]}>{item.comment}</Text>
                                        </View>
                                        <Text style={[styles.commentTime, { color: c.textFaint }]}>
                                            {formatTimeAgo(item.timestamp || item.createdAt)}
                                        </Text>
                                    </View>
                                </View>
                            ))
                        ) : (
                            <View style={styles.noComments}>
                                <View style={[styles.noCommentsIconCircle, { backgroundColor: c.iconTile }]}>
                                    <Ionicons name="chatbubbles-outline" size={22} color={c.primary} />
                                </View>
                                <Text style={[styles.noCommentsText, { color: c.textMuted }]}>
                                    No comments yet. Be the first to reply!
                                </Text>
                            </View>
                        )}
                    </ScrollView>

                    {/* Comment input — floats above the tab pill */}
                    <View style={[
                        styles.inputContainer,
                        { backgroundColor: c.card, borderColor: c.borderBlue },
                        shadow.card,
                        { marginBottom: keyboardVisible ? 8 : layout.tabBarClearance - 12 },
                    ]}>
                        <Image
                            source={{ uri: user?.profileImage || 'https://via.placeholder.com/40' }}
                            style={[styles.inputUserImage, { borderColor: c.borderBlue }]}
                        />
                        <TextInput
                            ref={inputRef}
                            style={[styles.textInput, { color: c.text }]}
                            placeholder="Write a comment..."
                            placeholderTextColor={c.textFaint}
                            value={commentText}
                            onChangeText={setCommentText}
                            multiline
                        />
                        <TouchableOpacity
                            onPress={handleComment}
                            disabled={!commentText.trim() || isSubmittingComment}
                            activeOpacity={0.8}
                            style={[styles.sendButton, { backgroundColor: commentText.trim() ? c.primary : c.iconTile }]}
                        >
                            {isSubmittingComment ? (
                                <ActivityIndicator size="small" color={commentText.trim() ? '#fff' : c.primary} />
                            ) : (
                                <Ionicons name="send" size={15} color={commentText.trim() ? '#fff' : c.textFaint} />
                            )}
                        </TouchableOpacity>
                    </View>
                </KeyboardAvoidingView>
            )}

            <ShareSheet
                visible={isShareSheetVisible}
                onClose={() => setShareSheetVisible(false)}
                post={postData}
            />
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1 },
    blob: { position: 'absolute', borderRadius: 999, opacity: 0.45 },
    blobTop: { width: 220, height: 220, top: -90, right: -70 },
    blobLeft: { width: 160, height: 160, top: 180, left: -90 },
    header: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 14, paddingVertical: 10,
    },
    navIconCircle: {
        width: 38, height: 38, borderRadius: 19, borderWidth: 1,
        justifyContent: 'center', alignItems: 'center',
    },
    headerTitle: { fontSize: 17, fontWeight: '800', letterSpacing: -0.3 },
    loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 14, paddingHorizontal: 24 },
    emptyIconCircle: { width: 64, height: 64, borderRadius: 32, justifyContent: 'center', alignItems: 'center' },
    emptyTitle: { fontSize: 17, fontWeight: '800' },
    goBackBtn: { borderRadius: 999, paddingVertical: 11, paddingHorizontal: 28 },
    goBackBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
    scrollView: { flex: 1 },
    scrollContent: { paddingHorizontal: 14, paddingTop: 4, paddingBottom: 20 },

    // Post card — author, text, media, stats and actions in one surface
    postCard: { borderRadius: 20, borderWidth: 1, padding: 14 },
    authorRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
    userImage: { width: 44, height: 44, borderRadius: 22, borderWidth: 2 },
    userInfo: { flex: 1, minWidth: 0 },
    userName: { fontSize: 15.5, fontWeight: '800', letterSpacing: -0.2 },
    metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
    postMeta: { fontSize: 12, fontWeight: '600', flexShrink: 1 },
    channelBadge: {
        flexDirection: 'row', alignItems: 'center',
        borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2,
    },
    channelBadgeText: { fontSize: 10.5, fontWeight: '700' },
    followBadge: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },

    description: { fontSize: 15, lineHeight: 23, fontWeight: '500', marginTop: 12 },
    translateButton: {
        flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 5,
        paddingVertical: 5, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, marginTop: 10,
    },
    translateButtonText: { fontSize: 12, fontWeight: '700' },

    pdfCard: {
        flexDirection: 'row', alignItems: 'center', gap: 11,
        padding: 12, borderRadius: 16, borderWidth: 1, marginTop: 12,
    },
    pdfIconContainer: { width: 42, height: 42, borderRadius: 13, justifyContent: 'center', alignItems: 'center' },
    pdfInfo: { flex: 1, minWidth: 0 },
    pdfTitle: { fontSize: 13.5, fontWeight: '800' },
    pdfSubtitle: { fontSize: 12, fontWeight: '600', marginTop: 1 },

    mediaWrap: { borderRadius: 16, overflow: 'hidden', marginTop: 12 },
    postImage: { width: '100%', borderRadius: 16 },
    multiImageItemWrap: { width: width - 56 },
    imageBadge: {
        position: 'absolute', top: 10, right: 10,
        backgroundColor: 'rgba(15,27,45,0.55)',
        paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999,
    },
    imageBadgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },

    videoSection: { marginTop: 12 },
    videoHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingBottom: 8 },
    videoBadgeDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#E11D48' },
    videoBadgeText: { fontSize: 10.5, fontWeight: '900', letterSpacing: 1.1, color: '#E11D48' },
    videoHeaderSpacer: { flex: 1 },
    hdBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
    hdText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.5, color: '#E11D48' },
    videoPlayerWrap: { overflow: 'hidden', borderRadius: 16, height: 320 },

    statsRow: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        marginTop: 14, paddingTop: 12, borderTopWidth: 1,
    },
    statText: { fontSize: 12.5, fontWeight: '700' },
    statDot: { width: 3, height: 3, borderRadius: 2, marginHorizontal: 4 },
    actionRow: {
        flexDirection: 'row', alignItems: 'center',
        marginTop: 8, paddingTop: 4, borderTopWidth: 1,
    },
    actionButton: {
        flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        paddingVertical: 10, marginVertical: 4, marginHorizontal: 4, borderRadius: 999, gap: 6,
    },
    actionDivider: { width: 1, height: 20 },
    actionText: { fontSize: 13, fontWeight: '700' },

    // Comments
    commentsHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 18, marginBottom: 12 },
    commentsHeader: { fontSize: 16, fontWeight: '800', letterSpacing: -0.2 },
    commentCountBadge: { paddingHorizontal: 9, paddingVertical: 2, borderRadius: 999 },
    commentCountText: { fontSize: 12, fontWeight: '800' },
    commentItem: { flexDirection: 'row', gap: 10, marginBottom: 14 },
    commentUserImage: { width: 34, height: 34, borderRadius: 17, borderWidth: 1 },
    commentContent: { flex: 1, minWidth: 0 },
    commentBubble: {
        borderWidth: 1, paddingHorizontal: 12, paddingVertical: 9,
        borderRadius: 16, borderTopLeftRadius: 6,
    },
    commentUserName: { fontSize: 13.5, fontWeight: '800', marginBottom: 2 },
    commentText: { fontSize: 14, lineHeight: 20, fontWeight: '500' },
    commentTime: { fontSize: 11, fontWeight: '600', marginTop: 4, marginLeft: 12 },
    noComments: { alignItems: 'center', paddingVertical: 26, gap: 10 },
    noCommentsIconCircle: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center' },
    noCommentsText: { fontSize: 13.5, fontWeight: '600', textAlign: 'center' },

    // Comment input
    inputContainer: {
        flexDirection: 'row', alignItems: 'center', gap: 10,
        marginHorizontal: 12, marginTop: 8,
        paddingHorizontal: 10, paddingVertical: 8,
        borderRadius: 28, borderWidth: 1,
    },
    inputUserImage: { width: 36, height: 36, borderRadius: 18, borderWidth: 1 },
    textInput: { flex: 1, fontSize: 14, fontWeight: '500', paddingVertical: 8, maxHeight: 110 },
    sendButton: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },

    // Share sheet
    modalOverlay: { flex: 1, backgroundColor: 'rgba(15,27,45,0.45)', justifyContent: 'flex-end' },
    bottomSheet: {
        backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28,
        paddingHorizontal: 20, paddingBottom: Platform.OS === 'ios' ? 36 : 20, paddingTop: 10,
    },
    sheetHandle: { width: 40, height: 4, backgroundColor: '#E4EDFB', borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
    sheetTitle: { fontSize: 18, fontWeight: '800', color: '#0F1B2D', marginBottom: 12, textAlign: 'center' },
    sheetOptions: { marginBottom: 14 },
    sheetOptionList: {
        flexDirection: 'row', alignItems: 'center', paddingVertical: 12,
        borderBottomWidth: 1, borderBottomColor: '#EEF3FB',
    },
    optionIconCircle: { width: 40, height: 40, borderRadius: 13, justifyContent: 'center', alignItems: 'center', marginRight: 13 },
    optionLabelList: { flex: 1, fontSize: 15, color: '#0F1B2D', fontWeight: '700' },
    cancelButton: { backgroundColor: '#FDECEC', paddingVertical: 14, borderRadius: 16, alignItems: 'center' },
    cancelButtonText: { fontSize: 14.5, fontWeight: '800', color: '#D64545' },
});

export default OpinionDetails;
