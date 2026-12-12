import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Heart } from 'lucide-react';
import axios from 'axios';
import clsx from 'clsx';
import { api, getErrorMessage, unwrap } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/Toast';
import type { UpvoteResult } from '@/types/api';

export interface UpvoteButtonProps {
  artworkId: string;
  count: number;
  hasUpvoted?: boolean;
  size?: 'sm' | 'md';
  className?: string;
  onChange?: (result: UpvoteResult) => void;
}

export function UpvoteButton({ artworkId, count, hasUpvoted = false, size = 'md', className, onChange }: UpvoteButtonProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const qc = useQueryClient();
  const [state, setState] = useState<UpvoteResult>({ upvoteCount: count, hasUpvoted });

  useEffect(() => {
    setState({ upvoteCount: count, hasUpvoted });
  }, [count, hasUpvoted]);

  const mutation = useMutation({
    mutationFn: (next: boolean) =>
      unwrap<UpvoteResult>(next ? api.post(`/artworks/${artworkId}/upvote`) : api.delete(`/artworks/${artworkId}/upvote`)),
    onMutate: (next) => {
      const previous = state;
      setState({ hasUpvoted: next, upvoteCount: Math.max(0, previous.upvoteCount + (next ? 1 : -1)) });
      return { previous };
    },
    onError: (err, next, ctx) => {
      // 409 on upvote means it already exists server-side: reflect that instead of rolling back
      if (axios.isAxiosError(err) && err.response?.status === 409 && next) {
        setState((s) => ({ hasUpvoted: true, upvoteCount: ctx?.previous.upvoteCount ?? s.upvoteCount }));
        return;
      }
      if (ctx) setState(ctx.previous);
      toast.error(getErrorMessage(err));
    },
    onSuccess: (result) => {
      setState(result);
      onChange?.(result);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['me', 'upvotes'] });
    },
  });

  const handleClick = () => {
    if (!user) {
      navigate('/login', { state: { from: `${location.pathname}${location.search}` } });
      return;
    }
    if (mutation.isPending) return;
    mutation.mutate(!state.hasUpvoted);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={state.hasUpvoted}
      aria-label={state.hasUpvoted ? `Remove upvote (${state.upvoteCount})` : `Upvote (${state.upvoteCount})`}
      className={clsx(
        'inline-flex items-center gap-1.5 border px-2.5 text-xs font-medium transition-colors',
        size === 'sm' ? 'h-7' : 'h-9 text-sm',
        state.hasUpvoted ? 'border-navy bg-navy text-warm' : 'border-muted-border bg-white text-navy hover:border-navy',
        className,
      )}
    >
      <Heart className={clsx('h-3.5 w-3.5', state.hasUpvoted && 'fill-lime text-lime')} aria-hidden="true" />
      <span className="tabular-nums">{state.upvoteCount}</span>
    </button>
  );
}
