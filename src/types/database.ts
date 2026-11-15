export type Json =
    | string
    | number
    | boolean
    | null
    | { [key: string]: Json | undefined }
    | Json[];

export interface Database {
    public: {
        Tables: {
            personas: {
                Row: {
                    id: string;
                    name: string;
                    brand: string;
                    tagline: string | null;
                    expertise_areas: string[];
                    voice_style: string;
                    content_guidelines: string | null;
                    platform_accounts: PlatformAccounts;
                    voice_pool: string[];
                    profile_image_url: string | null;
                    heygen_avatar_id: string | null;
                    heygen_voice_id: string | null;
                    canva_brand_kit_id: string | null;
                    canva_carousel_template_id: string | null;
                    blotato_template_id: string | null;
                    brand_id: string | null;
                    newsletter_url: string | null;
                    newsletter_cta: string | null;
                    image_subject_constraint: string | null;
                    content_guardrail: string | null;
                    guardrail_notebook_ids: string[] | null;
                    facebook_page_ids: string[] | null;
                    facebook_enabled: boolean;
                    default_music_url: string | null;
                    content_format: ContentFormat;
                    blotato_video_enabled: boolean;
                    style_brief: string | null;
                    is_active: boolean;
                    created_at: string;
                    updated_at: string;
                };
                Insert: {
                    id?: string;
                    name: string;
                    brand: string;
                    tagline?: string | null;
                    expertise_areas: string[];
                    voice_style: string;
                    content_guidelines?: string | null;
                    platform_accounts: PlatformAccounts;
                    voice_pool: string[];
                    profile_image_url?: string | null;
                    heygen_avatar_id?: string | null;
                    heygen_voice_id?: string | null;
                    canva_brand_kit_id?: string | null;
                    canva_carousel_template_id?: string | null;
                    blotato_template_id?: string | null;
                    brand_id?: string | null;
                    newsletter_url?: string | null;
                    newsletter_cta?: string | null;
                    image_subject_constraint?: string | null;
                    content_guardrail?: string | null;
                    guardrail_notebook_ids?: string[] | null;
                    facebook_page_ids?: string[] | null;
                    facebook_enabled?: boolean;
                    default_music_url?: string | null;
                    content_format?: ContentFormat;
                    blotato_video_enabled?: boolean;
                    style_brief?: string | null;
                    is_active?: boolean;
                    created_at?: string;
                    updated_at?: string;
                };
                Update: {
                    id?: string;
                    name?: string;
                    brand?: string;
                    tagline?: string | null;
                    expertise_areas?: string[];
                    voice_style?: string;
                    content_guidelines?: string | null;
                    platform_accounts?: PlatformAccounts;
                    voice_pool?: string[];
                    profile_image_url?: string | null;
                    heygen_avatar_id?: string | null;
                    heygen_voice_id?: string | null;
                    canva_brand_kit_id?: string | null;
                    canva_carousel_template_id?: string | null;
                    blotato_template_id?: string | null;
                    brand_id?: string | null;
                    newsletter_url?: string | null;
                    newsletter_cta?: string | null;
                    image_subject_constraint?: string | null;
                    content_guardrail?: string | null;
                    guardrail_notebook_ids?: string[] | null;
                    facebook_page_ids?: string[] | null;
                    facebook_enabled?: boolean;
                    default_music_url?: string | null;
                    content_format?: ContentFormat;
                    blotato_video_enabled?: boolean;
                    style_brief?: string | null;
                    is_active?: boolean;
                    created_at?: string;
                    updated_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "personas_brand_id_fkey";
                        columns: ["brand_id"];
                        isOneToOne: false;
                        referencedRelation: "brands";
                        referencedColumns: ["id"];
                    }
                ];
            };
            topics: {
                Row: {
                    id: string;
                    persona_id: string;
                    title: string;
                    hook: string;
                    historical_points: HistoricalPoint[];
                    topic_hash: string;
                    voice_id: string;
                    thumbnail_prompt: string | null;
                    publish_date: string | null;
                    publish_at: string | null;
                    publish_time: string;
                    status: TopicStatus;
                    created_at: string;
                    topics_approved_at: string | null;
                    content_ready_at: string | null;
                    approved_at: string | null;
                    published_at: string | null;
                    error_message: string | null;
                    retry_count: number;
                    is_evergreen: boolean;
                    source_verified: boolean;
                    requires_review: boolean;
                    review_reason: string | null;
                    reviewed_by: string | null;
                    reviewed_at: string | null;
                    content_channel: ContentChannel;
                    lecture_data: Json | null;
                    coo_auto_approved_at: string | null;
                };
                Insert: {
                    id?: string;
                    persona_id: string;
                    title: string;
                    hook: string;
                    historical_points: HistoricalPoint[];
                    topic_hash: string;
                    voice_id: string;
                    thumbnail_prompt?: string | null;
                    publish_date?: string | null;
                    publish_at?: string | null;
                    publish_time?: string;
                    status?: TopicStatus;
                    created_at?: string;
                    topics_approved_at?: string | null;
                    content_ready_at?: string | null;
                    approved_at?: string | null;
                    published_at?: string | null;
                    error_message?: string | null;
                    retry_count?: number;
                    is_evergreen?: boolean;
                    source_verified?: boolean;
                    requires_review?: boolean;
                    review_reason?: string | null;
                    reviewed_by?: string | null;
                    reviewed_at?: string | null;
                    content_channel?: ContentChannel;
                    lecture_data?: Json | null;
                    coo_auto_approved_at?: string | null;
                };
                Update: {
                    id?: string;
                    persona_id?: string;
                    title?: string;
                    hook?: string;
                    historical_points?: HistoricalPoint[];
                    topic_hash?: string;
                    voice_id?: string;
                    thumbnail_prompt?: string | null;
                    publish_date?: string | null;
                    publish_at?: string | null;
                    publish_time?: string;
                    status?: TopicStatus;
                    created_at?: string;
                    topics_approved_at?: string | null;
                    content_ready_at?: string | null;
                    approved_at?: string | null;
                    published_at?: string | null;
                    error_message?: string | null;
                    retry_count?: number;
                    is_evergreen?: boolean;
                    source_verified?: boolean;
                    requires_review?: boolean;
                    review_reason?: string | null;
                    reviewed_by?: string | null;
                    reviewed_at?: string | null;
                    content_channel?: ContentChannel;
                    lecture_data?: Json | null;
                    coo_auto_approved_at?: string | null;
                };
                Relationships: [
                    {
                        foreignKeyName: "topics_persona_id_fkey";
                        columns: ["persona_id"];
                        isOneToOne: false;
                        referencedRelation: "personas";
                        referencedColumns: ["id"];
                    }
                ];
            };
            content_pieces: {
                Row: {
                    id: string;
                    topic_id: string;
                    piece_type: PieceType;
                    piece_order: number;
                    /** Per-piece publish headline (migration 027). Null on rows
                     *  generated before it; daily-publish falls back to
                     *  caption_short then the topic title. */
                    title: string | null;
                    script: string | null;
                    caption_long: string | null;
                    caption_short: string | null;
                    thumbnail_prompt: string | null;
                    carousel_slides: CarouselSlide[] | null;
                    music_track: string | null;
                    blotato_job_id: string | null;
                    blotato_status: BlotatoStatus | null;
                    heygen_job_id: string | null;
                    heygen_status: string | null;
                    thumbnail_url: string | null;
                    canva_design_id: string | null;
                    video_url: string | null;
                    carousel_url: string | null;
                    published_platforms: PublishedPlatforms;
                    content_hash: string | null;
                    content_channel: ContentChannel;
                    hook_performance: string | null;
                    status: PieceStatus;
                    created_at: string;
                    produced_at: string | null;
                    published_at: string | null;
                    error_message: string | null;
                    retry_count: number;
                };
                Insert: {
                    id?: string;
                    topic_id: string;
                    piece_type: PieceType;
                    piece_order: number;
                    title?: string | null;
                    script?: string | null;
                    caption_long?: string | null;
                    caption_short?: string | null;
                    thumbnail_prompt?: string | null;
                    carousel_slides?: CarouselSlide[] | null;
                    music_track?: string | null;
                    blotato_job_id?: string | null;
                    blotato_status?: BlotatoStatus | null;
                    heygen_job_id?: string | null;
                    heygen_status?: string | null;
                    thumbnail_url?: string | null;
                    canva_design_id?: string | null;
                    video_url?: string | null;
                    carousel_url?: string | null;
                    published_platforms?: PublishedPlatforms;
                    content_hash?: string | null;
                    content_channel?: ContentChannel;
                    hook_performance?: string | null;
                    status?: PieceStatus;
                    created_at?: string;
                    produced_at?: string | null;
                    published_at?: string | null;
                    error_message?: string | null;
                    retry_count?: number;
                };
                Update: {
                    id?: string;
                    topic_id?: string;
                    piece_type?: PieceType;
                    piece_order?: number;
                    title?: string | null;
                    script?: string | null;
                    caption_long?: string | null;
                    caption_short?: string | null;
                    thumbnail_prompt?: string | null;
                    carousel_slides?: CarouselSlide[] | null;
                    music_track?: string | null;
                    blotato_job_id?: string | null;
                    blotato_status?: BlotatoStatus | null;
                    heygen_job_id?: string | null;
                    heygen_status?: string | null;
                    thumbnail_url?: string | null;
                    canva_design_id?: string | null;
                    video_url?: string | null;
                    carousel_url?: string | null;
                    published_platforms?: PublishedPlatforms;
                    content_hash?: string | null;
                    content_channel?: ContentChannel;
                    hook_performance?: string | null;
                    status?: PieceStatus;
                    created_at?: string;
                    produced_at?: string | null;
                    published_at?: string | null;
                    error_message?: string | null;
                    retry_count?: number;
                };
                Relationships: [
                    {
                        foreignKeyName: "content_pieces_topic_id_fkey";
                        columns: ["topic_id"];
                        isOneToOne: false;
                        referencedRelation: "topics";
                        referencedColumns: ["id"];
                    }
                ];
            };
            voices: {
                Row: {
                    id: string;
                    name: string;
                    gender: string | null;
                    accent: string | null;
                    style: string | null;
                    last_used_at: string | null;
                    use_count: number;
                    is_active: boolean;
                    created_at: string;
                };
                Insert: {
                    id: string;
                    name: string;
                    gender?: string | null;
                    accent?: string | null;
                    style?: string | null;
                    last_used_at?: string | null;
                    use_count?: number;
                    is_active?: boolean;
                    created_at?: string;
                };
                Update: {
                    id?: string;
                    name?: string;
                    gender?: string | null;
                    accent?: string | null;
                    style?: string | null;
                    last_used_at?: string | null;
                    use_count?: number;
                    is_active?: boolean;
                    created_at?: string;
                };
                Relationships: [];
            };
            audio_assets: {
                Row: {
                    id: string;
                    content_piece_id: string;
                    voice_id: string;
                    elevenlabs_request_id: string | null;
                    audio_url: string | null;
                    duration_seconds: number | null;
                    status: string;
                    created_at: string;
                };
                Insert: {
                    id?: string;
                    content_piece_id: string;
                    voice_id: string;
                    elevenlabs_request_id?: string | null;
                    audio_url?: string | null;
                    duration_seconds?: number | null;
                    status?: string;
                    created_at?: string;
                };
                Update: {
                    id?: string;
                    content_piece_id?: string;
                    voice_id?: string;
                    elevenlabs_request_id?: string | null;
                    audio_url?: string | null;
                    duration_seconds?: number | null;
                    status?: string;
                    created_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "audio_assets_content_piece_id_fkey";
                        columns: ["content_piece_id"];
                        isOneToOne: false;
                        referencedRelation: "content_pieces";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "audio_assets_voice_id_fkey";
                        columns: ["voice_id"];
                        isOneToOne: false;
                        referencedRelation: "voices";
                        referencedColumns: ["id"];
                    }
                ];
            };
            visual_assets: {
                Row: {
                    id: string;
                    content_piece_id: string;
                    asset_type: string;
                    source_service: string;
                    source_id: string | null;
                    asset_url: string | null;
                    metadata: Json;
                    status: string;
                    created_at: string;
                };
                Insert: {
                    id?: string;
                    content_piece_id: string;
                    asset_type: string;
                    source_service: string;
                    source_id?: string | null;
                    asset_url?: string | null;
                    metadata?: Json;
                    status?: string;
                    created_at?: string;
                };
                Update: {
                    id?: string;
                    content_piece_id?: string;
                    asset_type?: string;
                    source_service?: string;
                    source_id?: string | null;
                    asset_url?: string | null;
                    metadata?: Json;
                    status?: string;
                    created_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "visual_assets_content_piece_id_fkey";
                        columns: ["content_piece_id"];
                        isOneToOne: false;
                        referencedRelation: "content_pieces";
                        referencedColumns: ["id"];
                    }
                ];
            };
            published_log: {
                Row: {
                    id: string;
                    persona_id: string;
                    topic_id: string | null;
                    topic_title: string;
                    topic_hash: string;
                    published_at: string;
                    created_at: string;
                };
                Insert: {
                    id?: string;
                    persona_id: string;
                    topic_id?: string | null;
                    topic_title: string;
                    topic_hash: string;
                    published_at: string;
                    created_at?: string;
                };
                Update: {
                    id?: string;
                    persona_id?: string;
                    topic_id?: string | null;
                    topic_title?: string;
                    topic_hash?: string;
                    published_at?: string;
                    created_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "published_log_persona_id_fkey";
                        columns: ["persona_id"];
                        isOneToOne: false;
                        referencedRelation: "personas";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "published_log_topic_id_fkey";
                        columns: ["topic_id"];
                        isOneToOne: false;
                        referencedRelation: "topics";
                        referencedColumns: ["id"];
                    }
                ];
            };
            cost_tracking: {
                Row: {
                    id: string;
                    service: string;
                    operation: string;
                    topic_id: string | null;
                    content_piece_id: string | null;
                    cost_usd: number;
                    tokens_input: number | null;
                    tokens_output: number | null;
                    created_at: string;
                };
                Insert: {
                    id?: string;
                    service: string;
                    operation: string;
                    topic_id?: string | null;
                    content_piece_id?: string | null;
                    cost_usd: number;
                    tokens_input?: number | null;
                    tokens_output?: number | null;
                    created_at?: string;
                };
                Update: {
                    id?: string;
                    service?: string;
                    operation?: string;
                    topic_id?: string | null;
                    content_piece_id?: string | null;
                    cost_usd?: number;
                    tokens_input?: number | null;
                    tokens_output?: number | null;
                    created_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "cost_tracking_topic_id_fkey";
                        columns: ["topic_id"];
                        isOneToOne: false;
                        referencedRelation: "topics";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "cost_tracking_content_piece_id_fkey";
                        columns: ["content_piece_id"];
                        isOneToOne: false;
                        referencedRelation: "content_pieces";
                        referencedColumns: ["id"];
                    }
                ];
            };
            brands: {
                Row: {
                    id: string;
                    name: string;
                    vertical: string | null;
                    platform_accounts: Json;
                    cta_template: string | null;
                    music_style: string | null;
                    podcast_outro_cta: string | null;
                    intro_text_template: string | null;
                    outro_text_template: string | null;
                    background_image_url: string | null;
                    intro_style: string | null;
                    outro_style: string | null;
                    brand_color: string | null;
                    is_active: boolean;
                    created_at: string;
                    updated_at: string;
                };
                Insert: {
                    id?: string;
                    name: string;
                    vertical?: string | null;
                    platform_accounts?: Json;
                    cta_template?: string | null;
                    music_style?: string | null;
                    podcast_outro_cta?: string | null;
                    intro_text_template?: string | null;
                    outro_text_template?: string | null;
                    background_image_url?: string | null;
                    intro_style?: string | null;
                    outro_style?: string | null;
                    brand_color?: string | null;
                    is_active?: boolean;
                    created_at?: string;
                    updated_at?: string;
                };
                Update: {
                    id?: string;
                    name?: string;
                    vertical?: string | null;
                    platform_accounts?: Json;
                    cta_template?: string | null;
                    music_style?: string | null;
                    podcast_outro_cta?: string | null;
                    intro_text_template?: string | null;
                    outro_text_template?: string | null;
                    background_image_url?: string | null;
                    intro_style?: string | null;
                    outro_style?: string | null;
                    brand_color?: string | null;
                    is_active?: boolean;
                    created_at?: string;
                    updated_at?: string;
                };
                Relationships: [];
            };
            podcast_episodes: {
                Row: {
                    id: string;
                    topic_id: string | null;
                    brand_id: string | null;
                    persona_id: string | null;
                    title: string;
                    script: string | null;
                    audio_url: string | null;
                    duration_seconds: number | null;
                    rss_guid: string;
                    published_at: string | null;
                    status: PodcastStatus;
                    created_at: string;
                    updated_at: string;
                };
                Insert: {
                    id?: string;
                    topic_id?: string | null;
                    brand_id?: string | null;
                    persona_id?: string | null;
                    title: string;
                    script?: string | null;
                    audio_url?: string | null;
                    duration_seconds?: number | null;
                    rss_guid?: string;
                    published_at?: string | null;
                    status?: PodcastStatus;
                    created_at?: string;
                    updated_at?: string;
                };
                Update: {
                    id?: string;
                    topic_id?: string | null;
                    brand_id?: string | null;
                    persona_id?: string | null;
                    title?: string;
                    script?: string | null;
                    audio_url?: string | null;
                    duration_seconds?: number | null;
                    rss_guid?: string;
                    published_at?: string | null;
                    status?: PodcastStatus;
                    created_at?: string;
                    updated_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "podcast_episodes_topic_id_fkey";
                        columns: ["topic_id"];
                        isOneToOne: false;
                        referencedRelation: "topics";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "podcast_episodes_brand_id_fkey";
                        columns: ["brand_id"];
                        isOneToOne: false;
                        referencedRelation: "brands";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "podcast_episodes_persona_id_fkey";
                        columns: ["persona_id"];
                        isOneToOne: false;
                        referencedRelation: "personas";
                        referencedColumns: ["id"];
                    }
                ];
            };
            lecture_chapters: {
                Row: {
                    id: string;
                    brand_id: string | null;
                    persona_id: string | null;
                    chapter_number: number;
                    title: string;
                    week_number: number;
                    slide_content: Json;
                    key_concepts: string[] | null;
                    learning_objectives: string[] | null;
                    field_connections: string[] | null;
                    estimated_duration_min: number;
                    topic_id: string | null;
                    status: string;
                    created_at: string;
                    updated_at: string;
                };
                Insert: {
                    id?: string;
                    brand_id?: string | null;
                    persona_id?: string | null;
                    chapter_number: number;
                    title: string;
                    week_number: number;
                    slide_content: Json;
                    key_concepts?: string[] | null;
                    learning_objectives?: string[] | null;
                    field_connections?: string[] | null;
                    estimated_duration_min?: number;
                    topic_id?: string | null;
                    status?: string;
                    created_at?: string;
                    updated_at?: string;
                };
                Update: {
                    id?: string;
                    brand_id?: string | null;
                    persona_id?: string | null;
                    chapter_number?: number;
                    title?: string;
                    week_number?: number;
                    slide_content?: Json;
                    key_concepts?: string[] | null;
                    learning_objectives?: string[] | null;
                    field_connections?: string[] | null;
                    estimated_duration_min?: number;
                    topic_id?: string | null;
                    status?: string;
                    created_at?: string;
                    updated_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "lecture_chapters_brand_id_fkey";
                        columns: ["brand_id"];
                        isOneToOne: false;
                        referencedRelation: "brands";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "lecture_chapters_persona_id_fkey";
                        columns: ["persona_id"];
                        isOneToOne: false;
                        referencedRelation: "personas";
                        referencedColumns: ["id"];
                    },
                    {
                        foreignKeyName: "lecture_chapters_topic_id_fkey";
                        columns: ["topic_id"];
                        isOneToOne: false;
                        referencedRelation: "topics";
                        referencedColumns: ["id"];
                    }
                ];
            };
            errors: {
                Row: {
                    id: string;
                    source: string;
                    message: string;
                    topic_id: string | null;
                    persona_name: string | null;
                    environment: string;
                    severity: 'error' | 'warning' | 'info';
                    acknowledged: boolean;
                    acknowledged_at: string | null;
                    acknowledged_by: string | null;
                    created_at: string;
                };
                Insert: {
                    id?: string;
                    source: string;
                    message: string;
                    topic_id?: string | null;
                    persona_name?: string | null;
                    environment?: string;
                    severity?: 'error' | 'warning' | 'info';
                    acknowledged?: boolean;
                    acknowledged_at?: string | null;
                    acknowledged_by?: string | null;
                    created_at?: string;
                };
                Update: {
                    id?: string;
                    source?: string;
                    message?: string;
                    topic_id?: string | null;
                    persona_name?: string | null;
                    environment?: string;
                    severity?: 'error' | 'warning' | 'info';
                    acknowledged?: boolean;
                    acknowledged_at?: string | null;
                    acknowledged_by?: string | null;
                    created_at?: string;
                };
                Relationships: [];
            };
            workflow_locks: {
                Row: {
                    id: string;
                    workflow_id: string;
                    locked_at: string;
                    lock_token: string;
                    expires_at: string;
                };
                Insert: {
                    id?: string;
                    workflow_id: string;
                    locked_at?: string;
                    lock_token?: string;
                    expires_at: string;
                };
                Update: {
                    id?: string;
                    workflow_id?: string;
                    locked_at?: string;
                    lock_token?: string;
                    expires_at?: string;
                };
                Relationships: [];
            };
            performance_metrics: {
                Row: {
                    id: string;
                    content_piece_id: string | null;
                    platform: string;
                    views: number;
                    likes: number;
                    shares: number;
                    saves: number;
                    comments: number;
                    captured_at: string;
                    handle: string | null;
                    blotato_post_id: string | null;
                };
                Insert: {
                    id?: string;
                    content_piece_id?: string | null;
                    platform: string;
                    views?: number;
                    likes?: number;
                    shares?: number;
                    saves?: number;
                    comments?: number;
                    captured_at?: string;
                    handle?: string | null;
                    blotato_post_id?: string | null;
                };
                Update: {
                    id?: string;
                    content_piece_id?: string;
                    platform?: string;
                    views?: number;
                    likes?: number;
                    shares?: number;
                    saves?: number;
                    comments?: number;
                    captured_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "performance_metrics_content_piece_id_fkey";
                        columns: ["content_piece_id"];
                        isOneToOne: false;
                        referencedRelation: "content_pieces";
                        referencedColumns: ["id"];
                    }
                ];
            };
            content_ideas: {
                Row: {
                    id: string;
                    brand_id: string | null;
                    title: string;
                    category: string | null;
                    source_notes: string | null;
                    is_used: boolean;
                    created_at: string;
                };
                Insert: {
                    id?: string;
                    brand_id?: string | null;
                    title: string;
                    category?: string | null;
                    source_notes?: string | null;
                    is_used?: boolean;
                    created_at?: string;
                };
                Update: {
                    id?: string;
                    brand_id?: string | null;
                    title?: string;
                    category?: string | null;
                    source_notes?: string | null;
                    is_used?: boolean;
                    created_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "content_ideas_brand_id_fkey";
                        columns: ["brand_id"];
                        isOneToOne: false;
                        referencedRelation: "brands";
                        referencedColumns: ["id"];
                    }
                ];
            };
            reference_packs: {
                Row: {
                    id: string;
                    persona_id: string;
                    source_video_id: string;
                    source_channel: string | null;
                    source_url: string;
                    title: string;
                    view_count: number | null;
                    duration_seconds: number | null;
                    transcript_excerpt: string | null;
                    thumbnail_url: string | null;
                    thumbnail_style_notes: string | null;
                    metadata: Json;
                    created_at: string;
                };
                Insert: {
                    id?: string;
                    persona_id: string;
                    source_video_id: string;
                    source_channel?: string | null;
                    source_url: string;
                    title: string;
                    view_count?: number | null;
                    duration_seconds?: number | null;
                    transcript_excerpt?: string | null;
                    thumbnail_url?: string | null;
                    thumbnail_style_notes?: string | null;
                    metadata?: Json;
                    created_at?: string;
                };
                Update: {
                    id?: string;
                    persona_id?: string;
                    source_video_id?: string;
                    source_channel?: string | null;
                    source_url?: string;
                    title?: string;
                    view_count?: number | null;
                    duration_seconds?: number | null;
                    transcript_excerpt?: string | null;
                    thumbnail_url?: string | null;
                    thumbnail_style_notes?: string | null;
                    metadata?: Json;
                    created_at?: string;
                };
                Relationships: [
                    {
                        foreignKeyName: "reference_packs_persona_id_fkey";
                        columns: ["persona_id"];
                        isOneToOne: false;
                        referencedRelation: "personas";
                        referencedColumns: ["id"];
                    }
                ];
            };
        };
        Views: {
            cost_summary: {
                Row: {
                    date: string | null;
                    service: string | null;
                    operations: number | null;
                    total_cost: number | null;
                };
                Relationships: [];
            };
        };
        Functions: {
            get_lru_voice: {
                Args: { p_persona_id: string };
                Returns: string;
            };
            check_duplicate_topic: {
                Args: { p_persona_id: string; p_title: string; p_threshold?: number };
                Returns: { is_duplicate: boolean; similar_title: string; similarity: number }[];
            };
            get_topic_winners: {
                Args: { p_persona_id: string; p_days?: number; p_limit?: number };
                Returns: { title: string; views: number; likes: number }[];
            };
            get_account_performance: {
                Args: { p_days?: number };
                Returns: {
                    handle: string; brand: string; purpose: string; platform: string;
                    posts: number; views: number; likes: number; comments: number;
                    shares: number; saves: number; last_post: string;
                }[];
            };
            backfill_metric_handles: {
                Args: Record<string, never>;
                Returns: number;
            };
            count_recent_account_posts: {
                Args: { p_platform: string; p_account_id: string; p_hours?: number };
                Returns: number;
            };
        };
        Enums: Record<string, never>;
        CompositeTypes: Record<string, never>;
    };
}

// Custom types
export interface PlatformAccounts {
    tiktok?: string;
    instagram?: string;
    youtube?: string;
    threads?: string;
    twitter?: string;
    bluesky?: string;
    linkedin?: string;
    facebook?: string;
    /** Legacy single-page convention (Holloway/Ashford personas): a Facebook
     *  Page id stored directly on platform_accounts. Prefer persona.facebook_page_ids;
     *  this is a resolver fallback. */
    facebook_page?: string;
    fanbase?: string;
}

export interface HistoricalPoint {
    point: number;
    claim: string;
    source: string;
    year: string;
    /** Set on topics written by the office's source-first loop (lib/sourced-topics.ts):
     *  the page the claim came from and the passage on it that the claim rests on. */
    url?: string;
    quote?: string;
}

export interface CarouselSlide {
    slide: number;
    text: string;
    imagePrompt: string;
}

export interface PlatformStatus {
    status: 'pending' | 'published' | 'failed';
    post_id?: string;
    published_at?: string;
    /** When we submitted this post to Blotato. The cap counter's primary
     *  timestamp: a pending submission must count against the rolling-24h
     *  window from SUBMISSION time — falling back to the piece's created_at
     *  undercounts old backlog pieces submitted today (Codex review 2026-07-18,
     *  Major 1: exactly the catch-up-storm scenario the cap guards against). */
    submitted_at?: string;
    error?: string;
    /** Live post URL resolved from Blotato after publish. Written lazily by
     *  the analytics pull (getPostStatus → publicUrl) and used to join our
     *  submission UUIDs to Blotato's numeric published-post ids, whose
     *  analytics endpoint keys the engagement metrics. */
    post_url?: string;
    /** Number of failed attempts on this platform. Incremented by
     *  daily-publish on each retry. Capped by MAX_PLATFORM_RETRIES — at
     *  the cap we stop retrying so the topic settles as partially_published
     *  instead of burning hourly API calls on a permanently broken
     *  platform (revoked token, deleted account, etc.). */
    retry_count?: number;
}

export interface PublishedPlatforms {
    tiktok?: PlatformStatus;
    instagram?: PlatformStatus;
    youtube?: PlatformStatus;
    threads?: PlatformStatus;
    twitter?: PlatformStatus;
    bluesky?: PlatformStatus;
    linkedin?: PlatformStatus;
    facebook?: PlatformStatus;
}

export type TopicStatus =
    | 'draft'
    | 'topics_approved'
    | 'content_generating'
    | 'content_ready'
    | 'approved'
    | 'scheduled'
    | 'publishing'
    | 'partially_published'
    | 'published'
    | 'failed';

export type PieceType = 'long' | 'short_1' | 'short_2' | 'short_3' | 'short_4' | 'carousel' | 'lecture' | 'quote_video' | 'sourced_quote';

/** Persona production format — see migration 016. */
export type ContentFormat = 'standard' | 'quote_video' | 'sourced_quote';

export type PieceStatus =
    | 'pending'
    | 'generating'
    | 'ready'
    | 'processing'
    | 'produced'
    | 'publishing'
    | 'published'
    | 'failed';

export type BlotatoStatus = 'pending' | 'processing' | 'done' | 'failed';

export type PodcastStatus = 'draft' | 'generating' | 'ready' | 'published' | 'error';

export type ContentChannel = 'social' | 'podcast' | 'newsletter' | 'lecture';

// Convenience types
export type Persona = Database['public']['Tables']['personas']['Row'];
export type Topic = Database['public']['Tables']['topics']['Row'];
export type ContentPiece = Database['public']['Tables']['content_pieces']['Row'];
export type Voice = Database['public']['Tables']['voices']['Row'];
export type AudioAsset = Database['public']['Tables']['audio_assets']['Row'];
export type VisualAsset = Database['public']['Tables']['visual_assets']['Row'];
export type PublishedLogEntry = Database['public']['Tables']['published_log']['Row'];
export type CostEntry = Database['public']['Tables']['cost_tracking']['Row'];
export type Brand = Database['public']['Tables']['brands']['Row'];
export type PodcastEpisode = Database['public']['Tables']['podcast_episodes']['Row'];
export type WorkflowLock = Database['public']['Tables']['workflow_locks']['Row'];
export type PerformanceMetric = Database['public']['Tables']['performance_metrics']['Row'];
export type ContentIdea = Database['public']['Tables']['content_ideas']['Row'];
export type ReferencePack = Database['public']['Tables']['reference_packs']['Row'];

// Insert types
export type PersonaInsert = Database['public']['Tables']['personas']['Insert'];
export type TopicInsert = Database['public']['Tables']['topics']['Insert'];
export type ContentPieceInsert = Database['public']['Tables']['content_pieces']['Insert'];
export type VoiceInsert = Database['public']['Tables']['voices']['Insert'];

// Update types
export type PersonaUpdate = Database['public']['Tables']['personas']['Update'];
export type TopicUpdate = Database['public']['Tables']['topics']['Update'];
export type ContentPieceUpdate = Database['public']['Tables']['content_pieces']['Update'];

// Join types (Supabase select with nested relations)
export interface TopicWithPersona extends Topic {
    personas: Persona;
}

export interface TopicWithBrand extends Topic {
    personas: Persona & { brands: Brand | null };
}

// Lecture types

export type LectureSceneType = 'avatar_intro' | 'avatar_explain' | 'avatar_wrapup' | 'faceless_terminal' | 'faceless_diagram' | 'faceless_concepts';

export interface LectureScene {
    scene_number: number;
    scene_type: LectureSceneType;
    narration: string;
    visual_description: string;
    text_overlay?: string;
    duration_estimate_seconds: number;
}

export interface LectureData {
    chapter_number: number;
    week_number: number;
    learning_objectives: string[];
    key_concepts: string[];
    field_connections: string[];
    scenes: LectureScene[];
}

export interface LectureChapter {
    id: string;
    brand_id: string | null;
    persona_id: string | null;
    chapter_number: number;
    title: string;
    week_number: number;
    slide_content: { slide_number: number; texts: string[] }[];
    key_concepts: string[] | null;
    learning_objectives: string[] | null;
    field_connections: string[] | null;
    estimated_duration_min: number;
    topic_id: string | null;
    status: 'pending' | 'scripted' | 'producing' | 'ready' | 'published';
    created_at: string;
    updated_at: string;
}
