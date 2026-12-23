// Central React Query keys. Use these everywhere instead of inline string
// arrays so mutations always invalidate the exact query the screens read.
// (A typo'd key like ['opinionPosts'] vs ['opinion-posts'] silently
// invalidates nothing and the feed only updates on manual refresh.)
export const opinionKeys = {
    feed: ['opinion-posts'] as const,
    details: (postId?: string | null) => ['opinion-details', postId] as const,
};
