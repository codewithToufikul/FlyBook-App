import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
    View,
    Text,
    StyleSheet,
    FlatList,
    TextInput,
    TouchableOpacity,
    KeyboardAvoidingView,
    Platform,
    ActivityIndicator,
    Image,
    Keyboard,
    Dimensions,
    Alert,
    Switch,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { get, post } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'react-native';
import Toast from 'react-native-toast-message';
import SocketService from '../../services/SocketService';

const { width } = Dimensions.get('window');

interface Message {
    _id: string;
    senderId: string;
    senderName: string;
    text: string;
    timestamp: string;
    fileUrl?: string;
    fileType?: string;
}

const fetchMessages = async (channelId: string): Promise<Message[]> => {
    const response = await get<any>(`/api/channels/${channelId}/messages?limit=100`);
    return Array.isArray(response?.messages) ? response.messages : [];
};

const fetchChannelDetails = async (channelId: string) => {
    try {
        return await get<any>(`/api/channels/${channelId}`);
    } catch {
        return null;
    }
};

const ChannelChat = ({ route, navigation }: any) => {
    const { channelId, channelName } = route.params;
    const { user } = useAuth();
    const { isDark } = useTheme();
    const insets = useSafeAreaInsets();
    const [messageText, setMessageText] = useState('');
    const [broadcastToFeed, setBroadcastToFeed] = useState(false);
    const flatListRef = useRef<FlatList>(null);
    const queryClient = useQueryClient();

    // Fetch Channel Details (Members, Creator, Settings)
    const { data: channel, refetch: refetchChannel } = useQuery({
        queryKey: ['channel-details', channelId],
        queryFn: () => fetchChannelDetails(channelId),
    });

    const isMember = channel?.members?.includes(user?._id);
    const isCreator = String(channel?.creator) === String(user?._id);
    const canPost = !channel?.onlyAdminPost || isCreator;

    // Fetch Channel Messages
    const { data: messages = [], isLoading } = useQuery({
        queryKey: ['channel-messages', channelId],
        queryFn: () => fetchMessages(channelId),
    });

    // Real-Time Socket.io Connection & Event Listener
    useEffect(() => {
        SocketService.connect();
        SocketService.joinChannel(channelId);

        const handleNewMessage = (newMsg: Message) => {
            queryClient.setQueryData(['channel-messages', channelId], (old: Message[] = []) => {
                // Prevent duplicate messages
                if (old.some(m => m._id === newMsg._id)) return old;
                return [...old, newMsg];
            });
        };

        SocketService.onNewChannelMessage(handleNewMessage);

        return () => {
            SocketService.leaveChannel(channelId);
            SocketService.offNewChannelMessage();
        };
    }, [channelId, queryClient]);

    // Send Message Mutation
    const mutation = useMutation({
        mutationFn: (newMessage: any) => post(`/api/channels/${channelId}/messages`, newMessage),
        onSuccess: (data: any) => {
            if (data?.message) {
                queryClient.setQueryData(['channel-messages', channelId], (old: Message[] = []) => {
                    if (old.some(m => m._id === data.message._id)) return old;
                    return [...old, data.message];
                });
            }
            setMessageText('');
        },
        onError: (err: any) => {
            Alert.alert('Error', err.message || 'Failed to send message');
        },
    });

    // Join/Leave Channel Mutations
    const joinMutation = useMutation({
        mutationFn: () => post(`/api/channels/${channelId}/join`, { userId: user?._id }),
        onSuccess: () => {
            Toast.show({ type: 'success', text1: 'Joined channel!' });
            refetchChannel();
        },
    });

    const leaveMutation = useMutation({
        mutationFn: () => post(`/api/channels/${channelId}/leave`, { userId: user?._id }),
        onSuccess: () => {
            Toast.show({ type: 'info', text1: 'Left channel' });
            refetchChannel();
        },
    });

    const handleSendMessage = () => {
        if (!messageText.trim()) return;

        if (!canPost) {
            Alert.alert('Permission Denied', 'Only channel admins can post in this channel.');
            return;
        }

        const newMessage = {
            senderId: user?._id,
            senderName: user?.name,
            senderProfileImage: user?.profileImage || null,
            text: messageText.trim(),
            broadcastToFeed: broadcastToFeed,
            timestamp: new Date().toISOString(),
        };

        mutation.mutate(newMessage);
        Keyboard.dismiss();
    };

    const renderMessage = ({ item }: { item: Message }) => {
        const isMe = item.senderId === user?._id;

        return (
            <View style={[styles.messageContainer, isMe ? styles.myMessage : styles.otherMessage]}>
                {!isMe && (
                    <View style={[styles.senderAvatar, isDark && { backgroundColor: '#1e3a8a' }]}>
                        <Text style={styles.avatarText}>{item.senderName?.[0]?.toUpperCase() || '?'}</Text>
                    </View>
                )}
                <View style={[
                    styles.messageBubble,
                    isMe ? styles.myBubble : (isDark ? styles.otherBubbleDark : styles.otherBubble)
                ]}>
                    {!isMe && <Text style={[styles.senderName, isDark && { color: '#60A5FA' }]}>{item.senderName}</Text>}
                    <Text style={[styles.messageText, isMe ? styles.myMessageText : (isDark ? styles.otherMessageTextDark : styles.otherMessageText)]}>
                        {item.text}
                    </Text>
                    <Text style={[styles.timestamp, isDark && { color: 'rgba(255,255,255,0.3)' }]}>
                        {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </Text>
                </View>
            </View>
        );
    };

    const reversedMessages = useMemo(() => {
        return [...messages].reverse();
    }, [messages]);

    return (
        <KeyboardAvoidingView
            style={[styles.container, isDark && { backgroundColor: '#0f172a' }]}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
        >
            <StatusBar
                barStyle={isDark ? "light-content" : "dark-content"}
                backgroundColor={isDark ? "#1e293b" : "#FFFFFF"}
            />
            {/* Custom Header */}
            <View style={[
                styles.header,
                { paddingTop: insets.top },
                isDark && { backgroundColor: '#1e293b', borderBottomColor: '#334155' }
            ]}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
                    <Ionicons name="chevron-back" size={28} color={isDark ? "#F8FAFC" : "#1F2937"} />
                </TouchableOpacity>
                <View style={styles.headerInfo}>
                    <Text style={[styles.headerTitle, isDark && { color: '#F8FAFC' }]} numberOfLines={1}>{channelName}</Text>
                    <Text style={[styles.onlineStatus, isDark && { color: '#14b8a6' }]}>
                        {channel?.members?.length ? `${channel.members.length} members` : 'Community Channel'}
                    </Text>
                </View>

                {/* Join / Leave Action Button */}
                <TouchableOpacity
                    style={[
                        styles.joinBtn,
                        isMember ? styles.leaveBtnBg : styles.joinBtnBg,
                    ]}
                    onPress={() => (isMember ? leaveMutation.mutate() : joinMutation.mutate())}
                    disabled={joinMutation.isPending || leaveMutation.isPending}
                >
                    <Text style={styles.joinBtnText}>{isMember ? 'Joined' : '+ Join'}</Text>
                </TouchableOpacity>
            </View>

            {/* Read-Only Admin Banner if restricted */}
            {!canPost && (
                <View style={[styles.restrictedBanner, isDark && { backgroundColor: 'rgba(239, 68, 68, 0.15)' }]}>
                    <Ionicons name="lock-closed" size={16} color="#EF4444" style={{ marginRight: 6 }} />
                    <Text style={styles.restrictedText}>Only channel admins can post in this channel.</Text>
                </View>
            )}

            {isLoading ? (
                <View style={[styles.loadingContainer, isDark && { backgroundColor: '#0f172a' }]}>
                    <ActivityIndicator size="large" color={isDark ? "#14b8a6" : "#3B82F6"} />
                </View>
            ) : (
                <FlatList
                    ref={flatListRef}
                    data={reversedMessages}
                    renderItem={renderMessage}
                    keyExtractor={(item) => item._id || String(Math.random())}
                    contentContainerStyle={styles.messageList}
                    inverted
                />
            )}

            {/* Input Bar */}
            {canPost ? (
                <View style={[
                    styles.inputBarWrapper,
                    isDark && { backgroundColor: '#1e293b', borderTopColor: '#334155' }
                ]}>
                    {/* Optional Broadcast Option Bar */}
                    <View style={styles.broadcastRow}>
                        <Ionicons name="megaphone-outline" size={16} color={broadcastToFeed ? "#3B82F6" : (isDark ? "#64748b" : "#94A3B8")} />
                        <Text style={[styles.broadcastText, { color: isDark ? "#CBD5E1" : "#475569" }]}>
                            Broadcast to Public Feed
                        </Text>
                        <Switch
                            value={broadcastToFeed}
                            onValueChange={setBroadcastToFeed}
                            trackColor={{ false: isDark ? '#334155' : '#E2E8F0', true: '#93C5FD' }}
                            thumbColor={broadcastToFeed ? '#3B82F6' : '#F1F5F9'}
                            style={{ transform: [{ scaleX: 0.8 }, { scaleY: 0.8 }] }}
                        />
                    </View>

                    <View style={[
                        styles.inputBar,
                        { paddingBottom: Math.max(insets.bottom, 15) }
                    ]}>
                        <TouchableOpacity style={styles.attachButton}>
                            <Ionicons name="add-circle-outline" size={28} color={isDark ? "#94A3B8" : "#6B7280"} />
                        </TouchableOpacity>
                        <View style={[styles.inputContainer, isDark && { backgroundColor: '#0f172a' }]}>
                            <TextInput
                                style={[styles.input, isDark && { color: '#F8FAFC' }]}
                                placeholder="Type a message..."
                                placeholderTextColor={isDark ? "#4B5563" : "#9CA3AF"}
                                value={messageText}
                                onChangeText={setMessageText}
                                multiline
                            />
                        </View>
                        <TouchableOpacity
                            style={[
                                styles.sendButton,
                                !messageText.trim() && (isDark ? { backgroundColor: '#334155' } : styles.disabledSend)
                            ]}
                            onPress={handleSendMessage}
                            disabled={!messageText.trim() || mutation.isPending}
                        >
                            {mutation.isPending ? (
                                <ActivityIndicator size="small" color="#FFFFFF" />
                            ) : (
                                <Ionicons name="send" size={20} color="#FFFFFF" />
                            )}
                        </TouchableOpacity>
                    </View>
                </View>
            ) : null}
        </KeyboardAvoidingView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F3F4F6',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        paddingHorizontal: 10,
        paddingBottom: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#E5E7EB',
        elevation: 2,
    },
    backButton: {
        padding: 8,
    },
    headerInfo: {
        flex: 1,
        marginLeft: 4,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#1F2937',
    },
    onlineStatus: {
        fontSize: 12,
        color: '#10B981',
        fontWeight: '500',
    },
    joinBtn: {
        paddingHorizontal: 14,
        paddingVertical: 6,
        borderRadius: 16,
        marginRight: 6,
    },
    joinBtnBg: {
        backgroundColor: '#3B82F6',
    },
    leaveBtnBg: {
        backgroundColor: '#10B981',
    },
    joinBtnText: {
        color: '#FFFFFF',
        fontSize: 13,
        fontWeight: '600',
    },
    restrictedBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#FEE2E2',
        paddingVertical: 8,
        paddingHorizontal: 16,
    },
    restrictedText: {
        color: '#EF4444',
        fontSize: 13,
        fontWeight: '500',
    },
    messageList: {
        paddingHorizontal: 10,
        paddingVertical: 20,
    },
    messageContainer: {
        flexDirection: 'row',
        marginBottom: 15,
        maxWidth: '85%',
    },
    myMessage: {
        alignSelf: 'flex-end',
    },
    otherMessage: {
        alignSelf: 'flex-start',
    },
    senderAvatar: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#3B82F6',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 8,
        alignSelf: 'flex-end',
    },
    avatarText: {
        color: '#FFFFFF',
        fontSize: 14,
        fontWeight: 'bold',
    },
    messageBubble: {
        padding: 12,
        borderRadius: 20,
        elevation: 1,
    },
    myBubble: {
        backgroundColor: '#3B82F6',
        borderBottomRightRadius: 4,
    },
    otherBubble: {
        backgroundColor: '#FFFFFF',
        borderBottomLeftRadius: 4,
    },
    otherBubbleDark: {
        backgroundColor: '#1e293b',
        borderBottomLeftRadius: 4,
    },
    senderName: {
        fontSize: 12,
        fontWeight: '700',
        color: '#3B82F6',
        marginBottom: 4,
    },
    messageText: {
        fontSize: 16,
        lineHeight: 22,
    },
    myMessageText: {
        color: '#FFFFFF',
    },
    otherMessageText: {
        color: '#1F2937',
    },
    otherMessageTextDark: {
        color: '#F8FAFC',
    },
    timestamp: {
        fontSize: 10,
        color: 'rgba(0,0,0,0.4)',
        marginTop: 4,
        alignSelf: 'flex-end',
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    inputBarWrapper: {
        backgroundColor: '#FFFFFF',
        borderTopWidth: 1,
        borderTopColor: '#E5E7EB',
    },
    broadcastRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingTop: 8,
        gap: 8,
    },
    broadcastText: {
        fontSize: 12,
        fontWeight: '500',
        flex: 1,
    },
    inputBar: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingTop: 6,
    },
    attachButton: {
        padding: 5,
    },
    inputContainer: {
        flex: 1,
        backgroundColor: '#F3F4F6',
        borderRadius: 22,
        marginHorizontal: 10,
        paddingHorizontal: 15,
        paddingVertical: 8,
        justifyContent: 'center',
    },
    input: {
        fontSize: 16,
        color: '#1F2937',
        maxHeight: 100,
    },
    sendButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: '#3B82F6',
        justifyContent: 'center',
        alignItems: 'center',
        elevation: 2,
    },
    disabledSend: {
        backgroundColor: '#9CA3AF',
    },
});

export default ChannelChat;
