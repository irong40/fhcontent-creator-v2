-- sourced_quote topics carry one content_piece per point, so several rows share a piece_type.
-- Replace UNIQUE (topic_id, piece_type) with UNIQUE (topic_id, piece_type, piece_order).
-- Existing rows satisfy it (their piece_type is already unique per topic).
-- Undo: restore the old constraint, which only works while no topic has two sourced_quote pieces:
--   alter table public.content_pieces drop constraint content_pieces_topic_id_piece_type_order_key;
--   alter table public.content_pieces add constraint content_pieces_topic_id_piece_type_key unique (topic_id, piece_type);
alter table public.content_pieces drop constraint if exists content_pieces_topic_id_piece_type_key;
alter table public.content_pieces add constraint content_pieces_topic_id_piece_type_order_key unique (topic_id, piece_type, piece_order);
