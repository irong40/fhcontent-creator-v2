import {describe,it,expect,vi,beforeEach} from 'vitest';
const HELD=[{id:'held',status:'content_ready',requires_review:true,persona_id:'persona',personas:{}}];
const state=vi.hoisted(()=>({or:vi.fn(),paid:vi.fn(),card:vi.fn(),notify:vi.fn(),tables:[] as string[],topics:[] as unknown[],pieces:[] as unknown[]}));
vi.mock('@/lib/supabase/server',()=>({createAdminClient:()=>({rpc:async()=>({data:true,error:null}),from:(table:string)=>{state.tables.push(table);const chain={select:()=>chain,update:()=>chain,in:()=>chain,or:(v:string)=>{state.or(v);return chain;},lte:()=>chain,order:async()=>({data:state.topics,error:null}),eq:async()=>({data:state.pieces,error:null})};return chain;}})}));
vi.mock('../middleware',()=>({validateCronSecret:()=>true}));
vi.mock('@/lib/workflow-lock',()=>({acquireLock:async()=> 'lock',releaseLock:vi.fn()}));
vi.mock('@/lib/blotato',()=>({blotato:{createVideoFromPrompt:state.paid}}));
vi.mock('@/lib/openai',()=>({openai:{}}));
vi.mock('@/lib/gemini',()=>({gemini:{}}));
vi.mock('@/lib/claude',()=>({claude:{}}));
vi.mock('@/lib/storage',()=>({uploadAudio:state.paid,uploadImage:state.paid}));
vi.mock('@/lib/utils',()=>({estimateDalleCost:()=>0}));
vi.mock('@/lib/notifications',()=>({notifyError:state.notify}));
vi.mock('@/lib/carousel-slide',()=>({generateSlideWithLadder:state.paid,serializeAttempts:vi.fn()}));
vi.mock('@/lib/photo-provider',()=>({generatePhotoCascade:state.paid}));
vi.mock('@/lib/archival',()=>({buildArchivalQueries:vi.fn(),findArchivalImages:state.paid,ARCHIVAL_AUDIT_RULES:''}));
vi.mock('@/lib/huva-template',()=>({renderHuvaSlide:state.paid}));
vi.mock('@/lib/quote-template',()=>({renderQuoteCard:state.card}));
import {GET} from './route';
beforeEach(()=>{vi.clearAllMocks();state.tables=[];state.topics=HELD;state.pieces=[];});
describe('media text review hold',()=>{
 it('filters held topics and rejects one returned anyway before media calls',async()=>{
  const res=await GET(new Request('https://fixture/api/cron/daily-media'));
  expect(res.status).toBe(200);expect((await res.json()).processed).toBe(0);
  expect(state.or).toHaveBeenCalledWith('requires_review.is.null,requires_review.eq.false');
  expect(state.tables).toEqual(['topics']);expect(state.paid).not.toHaveBeenCalled();expect(state.card).not.toHaveBeenCalled();
 });
});
// qcheck 2026-12-21 r2: pin the quote-card wiring (route.ts quote_video stage) to buildQuoteCardText.
// Title and source are live topic d64cc5e9. The old wiring put the title's names on the gold
// line and the full source under it, so each author was printed twice on the card.
describe('quote card credit for a two-author topic',()=>{
 const count=(text:string,name:string)=>text.split(name).length-1;
 const SOURCE='Martin Luther King, Jr. and Clarence Jones, Draft of Second Emancipation Proclamation, An Appeal to President John F. Kennedy, submitted May 17, 1962 (Civil Rights Movement Archive)';
 it('names each author once: the source is the attribution, no separate source line',async()=>{
  state.topics=[{id:'d64cc5e9',title:'Martin Luther King, Clarence Jones: The Year of Living Reality',status:'content_ready',requires_review:false,persona_id:'fv',
   historical_points:[{claim:'However, we also know that to millions of Negroes throughout these United States',source:SOURCE,year:'1962'}],
   personas:{content_format:'quote_video',brand:'Freedom Voices',name:'Freedom Voices'}}];
  state.pieces=[{id:'piece-1',piece_type:'quote_video',carousel_url:null}];
  state.card.mockResolvedValue(Buffer.from('png'));
  const res=await GET(new Request('https://fixture/api/cron/daily-media'));
  const body=await res.json();
  expect(res.status).toBe(200);
  expect(state.notify).not.toHaveBeenCalled();
  expect(body.results[0]).toMatchObject({topicId:'d64cc5e9',carouselCreated:true,errors:[]});
  expect(state.card).toHaveBeenCalledTimes(1);
  const args=state.card.mock.calls[0][0];
  expect(args.attribution).toBe(SOURCE);
  expect(args.source).toBeUndefined();
  expect(args.year).toBe('1962');
  const printed=[args.attribution,args.source].filter(Boolean).join(' | ');
  expect(count(printed,'Martin Luther King')).toBe(1);
  expect(count(printed,'Clarence Jones')).toBe(1);
 });
});
