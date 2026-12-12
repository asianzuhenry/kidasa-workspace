import { Schema, model } from 'mongoose';

const upvoteSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    artwork: { type: Schema.Types.ObjectId, ref: 'Artwork', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// One upvote per user per artwork, enforced by the database.
upvoteSchema.index({ user: 1, artwork: 1 }, { unique: true });
upvoteSchema.index({ artwork: 1 });

export const Upvote = model('Upvote', upvoteSchema);
