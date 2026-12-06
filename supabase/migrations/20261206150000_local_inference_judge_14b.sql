-- The claim judge moves to qwen3:14b: qwen3:32b (20 GB) never finishes loading on the 12 GB GPU,
-- so every judge job timed out. 14b loads in ~75 s and answers in ~5 s. Not applied by the branch:
-- apply with the deploy.
-- Undo: alter table public.local_inference_jobs drop constraint local_inference_jobs_model_check,
--   add constraint local_inference_jobs_model_check check (model in ('qwen3:8b','qwen3:32b'));  (only with no 14b rows)
alter table public.local_inference_jobs drop constraint if exists local_inference_jobs_model_check;
alter table public.local_inference_jobs add constraint local_inference_jobs_model_check check (model in ('qwen3:8b','qwen3:14b','qwen3:32b'));
