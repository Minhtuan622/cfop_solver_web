import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";

export type SocialRelation = {
  following: boolean;
  followPending: boolean;
  followsYou: boolean;
  friend: boolean;
  requestSent: boolean;
  requestReceived: boolean;
  blockedByMe: boolean;
  blockedByThem: boolean;
};

export type SocialPerson = {
  id: number;
  displayName: string;
  avatarUrl: string | null;
  wcaId?: string | null;
  isPrivate: boolean;
};

/**
 * Mọi thao tác theo dõi, kết bạn, chặn dùng chung một bộ mutation. Xong việc thì làm mới cả nhánh `social`
 * (trang cá nhân, danh sách bạn bè, kết quả tìm kiếm) để mọi nút trên màn hình đổi theo cùng lúc.
 */
export function useSocialActions() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const { t } = useLanguage();
  const options = {
    onSuccess: () => queryClient.invalidateQueries(trpc.social.pathFilter()),
    onError: (error: unknown) => {
      toast.error(errorMessage(error, t));
    },
  };
  const follow = useMutation(trpc.social.follow.mutationOptions(options));
  const unfollow = useMutation(trpc.social.unfollow.mutationOptions(options));
  const respondFollowRequest = useMutation(trpc.social.respondFollowRequest.mutationOptions(options));
  const removeFollower = useMutation(trpc.social.removeFollower.mutationOptions(options));
  const sendFriendRequest = useMutation(trpc.social.sendFriendRequest.mutationOptions(options));
  const cancelFriendRequest = useMutation(trpc.social.cancelFriendRequest.mutationOptions(options));
  const respondFriendRequest = useMutation(trpc.social.respondFriendRequest.mutationOptions(options));
  const unfriend = useMutation(trpc.social.unfriend.mutationOptions(options));
  const block = useMutation(trpc.social.block.mutationOptions(options));
  const unblock = useMutation(trpc.social.unblock.mutationOptions(options));
  const all = [
    follow, unfollow, respondFollowRequest, removeFollower, sendFriendRequest,
    cancelFriendRequest, respondFriendRequest, unfriend, block, unblock,
  ];
  return {
    follow,
    unfollow,
    respondFollowRequest,
    removeFollower,
    sendFriendRequest,
    cancelFriendRequest,
    respondFriendRequest,
    unfriend,
    block,
    unblock,
    pending: all.some(mutation => mutation.isPending),
  };
}

export type SocialActions = ReturnType<typeof useSocialActions>;
