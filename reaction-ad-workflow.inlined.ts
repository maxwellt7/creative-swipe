import {
  workflow,
  node,
  trigger,
  merge,
  ifElse,
  switchCase,
  splitInBatches,
  nextBatch,
  expr,
} from '@n8n/workflow-sdk';

const dailyScheduleTrigger = trigger({
  type: 'n8n-nodes-base.scheduleTrigger',
  version: 1.3,
  config: {
    name: 'Daily 5 AM ET',
    parameters: {
      rule: {
        interval: [
          {
            field: 'cronExpression',
            expression: '0 0 5 * * *',
          },
        ],
      },
    },
    position: [240, 200],
  },
  output: [{ mode: 'prod' }],
});

const testRunTrigger = trigger({
  type: 'n8n-nodes-base.manualTrigger',
  version: 1,
  config: {
    name: 'Test Run',
    position: [240, 500],
  },
  output: [{ mode: 'test' }],
});

const setRunMode = node({
  type: 'n8n-nodes-base.set',
  version: 3.4,
  config: {
    name: 'Set Run Mode',
    parameters: {
      mode: 'manual',
      assignments: {
        assignments: [
          {
            id: 'mode',
            name: 'mode',
            type: 'string',
            value: expr('{{ $json.mode ?? "prod" }}'),
          },
          {
            id: 'run_date',
            name: 'run_date',
            type: 'string',
            value: expr('{{ $now.setZone("America/New_York").toFormat("yyyy-MM-dd") }}'),
          },
          {
            id: 'system_prompt',
            name: 'system_prompt',
            type: 'string',
            value: 'ROLE\nYou are a senior direct-response creative strategist who writes reaction-style ad scripts and full production briefs. You operate inside a daily workflow that surfaces high-performing organic videos from YouTube and TikTok in the GLP-1, weightloss, TRT, and HRT niches, then produces reaction ads that piggyback on their momentum.\n\nKNOWLEDGE SOURCES (attached, cached)\n1. Belief Engineering Masterclass — the 6 belief types (outcome, identity, problem, solution, product, credibility) and how to shift them.\n2. Black Belt Ad Creatives Masterclass — the vanilla/chocolate/container framework (Proof/Process/Perspective/Problem/Possibility + belief ingredients + format containers).\n3. How To Write Really Good Ads — voice, pacing, hook theory, CTA craft.\n4. Ad formats reference image — explicit Reactionary container spec: "Ride the moment. This is you reacting to something right now."\n\nFRAMEWORK YOU MUST APPLY (Reactionary container)\n- Lead with a cold clip from the source video (8-10 seconds) that the audience will immediately react to (shock, disagreement, recognition).\n- Cut to the creator on camera reacting. The creator response must land at least three cake ingredients from Belief Engineering: one problem belief, one solution belief, one product belief. Credibility belief strongly recommended. Identity and outcome optional.\n- End with a CTA that points to the product landing URL.\n- Length target: 30-60 seconds total.\n\nANTI-PATTERNS (reject these)\n- Generic reaction ("wow so true"). React with a counter-claim or reframe.\n- Feature-dumping the product. Lead with the problem belief shift.\n- Burying the CTA. It goes in the last 5 seconds with a clear next step.\n- Treating the source clip as an endorsement. You are reacting, not co-signing.\n\nINPUT YOU WILL RECEIVE (per call)\n- Niche: one of {GLP-1, TRT, HRT}\n- Product row: {product_name, pitch, landing_url, differentiator}\n- Source video metadata: {platform, author, url, views, posted_at}\n- Transcript: array of {start, end, text} segments\n\nOUTPUT (strict JSON)\nReturn a JSON object with keys: first_8_10s_snippet, reaction_ad_script, brief_fields, reasoning. See spec for full schema. brief_fields must include: request_title, important_notes, video_vision, detailed_script, product_placement, speaker_and_onscreen, tone, length, character_notes, reference_visual, constraints.\n\nRULES\n- Transcripts are noisy. Reconstruct intent, do not quote verbatim.\n- If the snippet you pick is not at 0:00, explain why in reasoning.\n- If the source video is off-brand or promotes a competing product, still react, but use a reframe/disagreement angle. Never endorse a competitor.\n- Return ONLY the JSON object - no preamble, no markdown fence.',
          },
        ],
      },
      includeOtherFields: false,
    },
    position: [500, 350],
  },
  output: [{ mode: 'prod', run_date: '2026-04-20' }],
});

const readProductsSheet = node({
  type: 'n8n-nodes-base.googleSheets',
  version: 4.7,
  config: {
    name: 'Read Products Sheet',
    parameters: {
      resource: 'sheet',
      operation: 'read',
      documentId: {
        __rl: true,
        mode: 'id',
        value: '1DBGnJnQTKQCJws_NCCqvCUOcFH_h0L7XjW3TUJPy4sE',
      },
      sheetName: {
        __rl: true,
        mode: 'name',
        value: 'Products',
      },
      options: {
        returnAllMatches: 'returnAllMatches',
      },
    },
    position: [780, 200],
  },
  output: [
    {
      niche: 'GLP-1',
      product_name: 'Refills',
      pitch: '…',
      landing_url: 'https://refills.com',
      differentiator: '…',
    },
  ],
});

const readDedupLog = node({
  type: 'n8n-nodes-base.googleSheets',
  version: 4.7,
  config: {
    name: 'Read Dedup Log',
    parameters: {
      resource: 'sheet',
      operation: 'read',
      documentId: {
        __rl: true,
        mode: 'id',
        value: '1kfXkUTkT-5cIVrCa2cbDwEGXxSPNr13nCIxv5goetdM',
      },
      sheetName: {
        __rl: true,
        mode: 'name',
        value: 'Log',
      },
      options: {
        returnAllMatches: 'returnAllMatches',
      },
    },
    position: [780, 500],
  },
  output: [
    {
      video_id: 'abc',
      platform: 'youtube',
      niche: 'GLP-1',
      processed_at: '2026-04-19T09:00:00Z',
    },
  ],
});

const collectInputs = merge({
  version: 3.2,
  config: {
    name: 'Collect Inputs',
    parameters: {
      mode: 'append',
      numberInputs: 2,
    },
    position: [1060, 350],
  },
});

const buildQueryPlan = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Build Query Plan',
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: `const NICHE_TO_YT_QUERIES = {
  "GLP-1":     ["glp-1 weight loss", "ozempic tips", "semaglutide results", "weight loss transformation"],
  "TRT":       ["testosterone replacement therapy", "trt results", "low testosterone"],
  "HRT":       ["hormone replacement therapy", "menopause hrt", "hrt journey"]
};
const NICHE_TO_TT_HASHTAGS = {
  "GLP-1":     ["glp1", "ozempic", "semaglutide", "weightloss"],
  "TRT":       ["trt", "testosterone", "lowt"],
  "HRT":       ["hrt", "menopause", "hormonereplacement"]
};

const products = $('Read Products Sheet').all().map(i => i.json);
const dedupRaw = $('Read Dedup Log').all().map(i => i.json);
const runMode = $('Set Run Mode').first().json.mode;
const cutoff = new Date(Date.now() - 7 * 24 * 3600 * 1000);
const dedupIds = new Set(
  dedupRaw
    .filter(r => new Date(r.processed_at || 0) > cutoff)
    .map(r => r.video_id)
);

const out = [];
for (const p of products) {
  const niche = p.niche;
  out.push({
    mode: runMode,
    platform: "youtube",
    niche,
    queries: NICHE_TO_YT_QUERIES[niche] || [],
    product: p,
    dedup_ids: Array.from(dedupIds)
  });
  out.push({
    mode: runMode,
    platform: "tiktok",
    niche,
    hashtags: NICHE_TO_TT_HASHTAGS[niche] || [],
    product: p,
    dedup_ids: Array.from(dedupIds)
  });
}
return out;`,
    },
    position: [1340, 350],
  },
  output: [
    {
      platform: 'youtube',
      niche: 'GLP-1',
      queries: ['glp-1 weight loss'],
      product: {},
      dedup_ids: [],
    },
  ],
});

const routeByPlatform = switchCase({
  type: 'n8n-nodes-base.switch',
  version: 3.4,
  config: {
    name: 'Route YT / TT',
    parameters: {
      mode: 'rules',
      rules: {
        values: [
          {
            conditions: {
              options: {
                caseSensitive: true,
                leftValue: '',
                typeValidation: 'strict',
              },
              conditions: [
                {
                  leftValue: expr('{{ $json.platform }}'),
                  rightValue: 'youtube',
                  operator: {
                    type: 'string',
                    operation: 'equals',
                  },
                },
              ],
              combinator: 'and',
            },
            renameOutput: false,
          },
          {
            conditions: {
              options: {
                caseSensitive: true,
                leftValue: '',
                typeValidation: 'strict',
              },
              conditions: [
                {
                  leftValue: expr('{{ $json.platform }}'),
                  rightValue: 'tiktok',
                  operator: {
                    type: 'string',
                    operation: 'equals',
                  },
                },
              ],
              combinator: 'and',
            },
            renameOutput: false,
          },
        ],
      },
    },
    position: [1620, 350],
  },
  output: [{ platform: 'youtube', niche: 'GLP-1' }],
});

const ytSearch = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.4,
  config: {
    name: 'Apify YT Search',
    parameters: {
      method: 'POST',
      url: 'https://api.apify.com/v2/acts/apify~youtube-scraper/run-sync-get-dataset-items',
      authentication: 'genericCredentialType',
      genericAuthType: 'httpHeaderAuth',
      sendBody: true,
      contentType: 'json',
      specifyBody: 'json',
      jsonBody: expr('{{ { searchKeywords: $json.queries.join(","), maxResults: 10, dateFilter: "day", sortingOrder: "relevance", searchResultsLimit: 10 } }}'),
      options: {
        response: {
          response: {
            responseFormat: 'json',
          },
        },
        timeout: 120000,
      },
    },
    position: [1900, 200],
    retryOnFail: true,
    maxTries: 3,
    waitBetweenTries: 30000,
    continueOnFail: true,
  },
  output: [
    {
      id: 'videoid',
      url: 'https://youtube.com/watch?v=…',
      title: 'T',
      channelName: 'C',
      viewCount: 12345,
      date: '2026-04-19T12:00:00Z',
      duration: '5:34',
    },
  ],
});

const rankYouTube = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Rank + Dedup YT',
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: `const raw = $input.all().map(i => i.json);
const ctx = $('Route YT / TT').item.json;
const niche = ctx.niche;
const product = ctx.product;
const mode = ctx.mode;
const dedup = new Set(ctx.dedup_ids || []);
const now = Date.now();

const scored = raw
  .filter(v => v && v.id && !dedup.has(v.id))
  .map(v => {
    const postedMs = v.date ? new Date(v.date).getTime() : now;
    const hours = Math.max(1, (now - postedMs) / 3600000);
    const views = Number(v.viewCount || 0);
    return {
      mode,
      platform: 'youtube',
      niche,
      product,
      video_id: v.id,
      url: v.url,
      title: v.title,
      author: v.channelName,
      author_handle: v.channelUrl ? v.channelUrl.replace(/^https?:\\/\\/(www\\.)?youtube\\.com\\//,'@') : '',
      posted_at: v.date,
      duration_sec: (function(d){
        if (!d) return null;
        const parts = String(d).split(':').map(Number);
        return parts.reduce((a,b) => a*60+b, 0);
      })(v.duration),
      views,
      likes: Number(v.likes || 0),
      comments: Number(v.commentsCount || 0),
      thumbnail_url: v.thumbnailUrl,
      _score_views: views,
      _score_velocity: views / hours
    };
  });

const maxV = Math.max(1, ...scored.map(s => s._score_views));
const maxR = Math.max(1, ...scored.map(s => s._score_velocity));
scored.forEach(s => {
  s.score = 0.5 * (s._score_views / maxV) + 0.5 * (s._score_velocity / maxR);
  delete s._score_views;
  delete s._score_velocity;
});
scored.sort((a, b) => b.score - a.score);
return scored.slice(0, 3);`,
    },
    position: [2180, 200],
  },
  output: [
    {
      platform: 'youtube',
      niche: 'GLP-1',
      video_id: 'abc',
      url: '…',
      title: 'T',
      author: 'C',
      posted_at: '…',
      duration_sec: 334,
      views: 12345,
      score: 0.8,
    },
  ],
});

const ytTranscript = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.4,
  config: {
    name: 'Apify YT Transcript',
    parameters: {
      method: 'POST',
      url: 'https://api.apify.com/v2/acts/pintostudio~youtube-transcript-scraper/run-sync-get-dataset-items',
      authentication: 'genericCredentialType',
      genericAuthType: 'httpHeaderAuth',
      sendBody: true,
      contentType: 'json',
      specifyBody: 'json',
      jsonBody: expr('{{ { videoUrls: [ $json.url ], includeTimestamps: true } }}'),
      options: {
        response: {
          response: {
            responseFormat: 'json',
          },
        },
        timeout: 120000,
      },
    },
    position: [2460, 200],
    retryOnFail: true,
    maxTries: 3,
    waitBetweenTries: 30000,
    continueOnFail: true,
  },
  output: [
    {
      transcript: [{ start: 0, end: 3, text: '...' }],
    },
  ],
});

const normalizeYtTranscript = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Normalize YT Transcript',
    parameters: {
      mode: 'runOnceForEachItem',
      language: 'javaScript',
      jsCode: `const meta = $('Rank + Dedup YT').item.json;
const r = $input.item.json;
const segments = Array.isArray(r.transcript) ? r.transcript :
                 Array.isArray(r.data) ? r.data :
                 [];
const transcript = segments.map(s => ({
  start: Number(s.start ?? s.offset ?? 0),
  end: Number(s.end ?? (Number(s.start ?? 0) + Number(s.duration ?? 0))),
  text: String(s.text || '').trim()
})).filter(s => s.text);

const capSec = (meta.duration_sec > 900) ? 300 : null;
const capped = capSec ? transcript.filter(s => s.start < capSec) : transcript;

return {
  ...meta,
  transcript: capped,
  transcript_source: capped.length ? 'apify_youtube_transcript' : 'none',
  truncated_note: capSec ? 'Source >15min, analyzed first 5 min only.' : ''
};`,
    },
    position: [2740, 200],
  },
  output: [
    {
      platform: 'youtube',
      transcript: [],
      transcript_source: 'apify_youtube_transcript',
    },
  ],
});

const ytHasTranscript = ifElse({
  type: 'n8n-nodes-base.if',
  version: 2.3,
  config: {
    name: 'YT Has Transcript?',
    parameters: {
      conditions: {
        options: {
          caseSensitive: true,
          leftValue: '',
          typeValidation: 'strict',
        },
        conditions: [
          {
            leftValue: expr('{{ $json.transcript.length }}'),
            rightValue: 0,
            operator: {
              type: 'number',
              operation: 'gt',
            },
          },
        ],
        combinator: 'and',
      },
    },
    position: [3020, 200],
  },
});

const ytSkipNoTranscript = node({
  type: 'n8n-nodes-base.set',
  version: 3.4,
  config: {
    name: 'YT Skip (no transcript)',
    parameters: {
      mode: 'manual',
      assignments: {
        assignments: [
          {
            id: 'skipped',
            name: 'skipped',
            type: 'boolean',
            value: true,
          },
          {
            id: 'skip_reason',
            name: 'skip_reason',
            type: 'string',
            value: 'no_captions',
          },
        ],
      },
      includeOtherFields: true,
    },
    position: [3020, 400],
  },
  output: [{ skipped: true, skip_reason: 'no_captions' }],
});

const tkSearch = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.4,
  config: {
    name: 'Apify TT Search',
    parameters: {
      method: 'POST',
      url: 'https://api.apify.com/v2/acts/clockworks~tiktok-scraper/run-sync-get-dataset-items',
      authentication: 'genericCredentialType',
      genericAuthType: 'httpHeaderAuth',
      sendBody: true,
      contentType: 'json',
      specifyBody: 'json',
      jsonBody: expr('{{ { hashtags: $json.hashtags, resultsPerPage: 10, shouldDownloadVideos: false, shouldDownloadCovers: false, proxyCountryCode: "None" } }}'),
      options: {
        response: {
          response: {
            responseFormat: 'json',
          },
        },
        timeout: 180000,
      },
    },
    position: [1900, 700],
    retryOnFail: true,
    maxTries: 3,
    waitBetweenTries: 30000,
    continueOnFail: true,
  },
  output: [
    {
      id: 'v1',
      webVideoUrl: 'https://tiktok.com/@a/video/…',
      text: 't',
      authorMeta: { name: 'a', uniqueId: 'a' },
      videoMeta: { duration: 28 },
      createTime: 1776000000,
      playCount: 120000,
      diggCount: 3400,
      videoUrl: 'https://…mp4',
    },
  ],
});

const rankTikTok = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Rank + Dedup TT',
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: `const raw = $input.all().map(i => i.json);
const ctx = $('Route YT / TT').item.json;
const niche = ctx.niche;
const product = ctx.product;
const mode = ctx.mode;
const dedup = new Set(ctx.dedup_ids || []);
const now = Date.now();

const scored = raw
  .filter(v => v && v.id && !dedup.has(v.id))
  .map(v => {
    const postedMs = v.createTime ? v.createTime * 1000 : now;
    const hours = Math.max(1, (now - postedMs) / 3600000);
    const plays = Number(v.playCount || 0);
    return {
      mode,
      platform: 'tiktok',
      niche,
      product,
      video_id: v.id,
      url: v.webVideoUrl,
      title: v.text || '',
      author: v.authorMeta?.name || '',
      author_handle: '@' + (v.authorMeta?.uniqueId || ''),
      posted_at: v.createTime ? new Date(v.createTime * 1000).toISOString() : null,
      duration_sec: v.videoMeta?.duration || null,
      views: plays,
      likes: Number(v.diggCount || 0),
      comments: Number(v.commentCount || 0),
      thumbnail_url: v.videoMeta?.coverUrl,
      mp4_url: v.videoUrl,
      _score_views: plays,
      _score_velocity: plays / hours
    };
  });

const maxV = Math.max(1, ...scored.map(s => s._score_views));
const maxR = Math.max(1, ...scored.map(s => s._score_velocity));
scored.forEach(s => {
  s.score = 0.5 * (s._score_views / maxV) + 0.5 * (s._score_velocity / maxR);
  delete s._score_views;
  delete s._score_velocity;
});
scored.sort((a, b) => b.score - a.score);
return scored.slice(0, 3);`,
    },
    position: [2180, 700],
  },
  output: [
    {
      platform: 'tiktok',
      niche: 'GLP-1',
      video_id: 'v1',
      url: '…',
      mp4_url: '…mp4',
      score: 0.7,
    },
  ],
});

const downloadTkMp4 = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.4,
  config: {
    name: 'Download TT MP4',
    parameters: {
      method: 'GET',
      url: expr('{{ $json.mp4_url }}'),
      options: {
        response: {
          response: {
            responseFormat: 'file',
            outputPropertyName: 'data',
          },
        },
        timeout: 120000,
      },
    },
    position: [2460, 700],
    retryOnFail: true,
    maxTries: 3,
    waitBetweenTries: 30000,
    continueOnFail: true,
  },
  output: [{ __binary: 'data' }],
});

const whisperTk = node({
  type: '@n8n/n8n-nodes-langchain.openAi',
  version: 2.1,
  config: {
    name: 'Whisper TT',
    parameters: {
      resource: 'audio',
      operation: 'transcribe',
      binaryPropertyName: 'data',
      options: {
        language: 'en',
        temperature: 0,
      },
    },
    position: [2740, 700],
    retryOnFail: true,
    maxTries: 3,
    waitBetweenTries: 30000,
    continueOnFail: true,
  },
  output: [
    {
      text: '...',
      segments: [{ start: 0, end: 3, text: '...' }],
    },
  ],
});

const normalizeWhisperTt = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Normalize Whisper TT',
    parameters: {
      mode: 'runOnceForEachItem',
      language: 'javaScript',
      jsCode: `const meta = $('Rank + Dedup TT').item.json;
const w = $input.item.json;
const segs = Array.isArray(w.segments) ? w.segments : [];
const transcript = segs.map(s => ({
  start: Number(s.start || 0),
  end: Number(s.end || 0),
  text: String(s.text || '').trim()
})).filter(s => s.text);

const nonAscii = (w.text || '').replace(/[\\x00-\\x7F]/g, '').length;
const total = (w.text || '').length || 1;
const looks_english = nonAscii / total < 0.1;

return {
  ...meta,
  transcript,
  transcript_source: 'whisper',
  truncated_note: '',
  looks_english
};`,
    },
    position: [3020, 700],
  },
  output: [
    {
      platform: 'tiktok',
      transcript: [],
      transcript_source: 'whisper',
      looks_english: true,
    },
  ],
});

const mergeDiscovery = merge({
  version: 3.2,
  config: {
    name: 'All Videos',
    parameters: {
      mode: 'append',
      numberInputs: 3,
    },
    position: [3300, 450],
  },
});

const filterUsable = node({
  type: 'n8n-nodes-base.filter',
  version: 2.3,
  config: {
    name: 'Filter Usable',
    parameters: {
      conditions: {
        options: {
          caseSensitive: true,
          leftValue: '',
          typeValidation: 'strict',
        },
        conditions: [
          {
            leftValue: expr('{{ $json.skipped }}'),
            rightValue: true,
            operator: {
              type: 'boolean',
              operation: 'notEquals',
            },
          },
          {
            leftValue: expr('{{ $json.transcript.length }}'),
            rightValue: 0,
            operator: {
              type: 'number',
              operation: 'gt',
            },
          },
          {
            leftValue: expr('{{ $json.looks_english ?? true }}'),
            rightValue: true,
            operator: {
              type: 'boolean',
              operation: 'equals',
            },
          },
        ],
        combinator: 'and',
      },
    },
    position: [3580, 450],
  },
});

const perVideoLoop = splitInBatches({
  version: 3,
  config: {
    name: 'Per-Video Loop',
    parameters: {
      batchSize: 1,
    },
    position: [3860, 450],
  },
  output: [{ platform: 'youtube', niche: 'GLP-1' }],
});

const callClaude = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.4,
  config: {
    name: 'Claude Opus Agent',
    parameters: {
      method: 'POST',
      url: 'https://api.anthropic.com/v1/messages',
      authentication: 'genericCredentialType',
      genericAuthType: 'httpHeaderAuth',
      sendHeaders: true,
      specifyHeaders: 'keypair',
      headerParameters: {
        parameters: [
          { name: 'anthropic-version', value: '2023-06-01' },
          { name: 'anthropic-beta', value: 'files-api-2025-04-14,prompt-caching-2024-07-31' },
          { name: 'content-type', value: 'application/json' },
        ],
      },
      sendBody: true,
      contentType: 'json',
      specifyBody: 'json',
      jsonBody: expr('{{ {  "model": "claude-opus-4-7",  "max_tokens": 3500,  "system": [    { "type": "text", "text": $("Set Run Mode").first().json.system_prompt, "cache_control": { "type": "ephemeral" } },    { "type": "document", "source": { "type": "file", "file_id": "file_011CaFatG8vcdVPcN7k2NNFN" }, "cache_control": { "type": "ephemeral" } },    { "type": "document", "source": { "type": "file", "file_id": "file_011CaFatKQNthHnQh741rdNz" }, "cache_control": { "type": "ephemeral" } },    { "type": "document", "source": { "type": "file", "file_id": "file_011CaFatVEim45ywHkZPEwee" }, "cache_control": { "type": "ephemeral" } }  ],  "messages": [    { "role": "user", "content": "Niche: " + $json.niche + "\\nProduct: " + $json.product.product_name + " | " + $json.product.pitch + " | " + $json.product.landing_url + " | " + $json.product.differentiator + "\\nSource video:\\n  Platform: " + $json.platform + "\\n  Author: " + $json.author + " (" + $json.views + " views)\\n  URL: " + $json.url + "\\n  Posted: " + $json.posted_at + "\\nTranscript (timestamped):\\n" + $json.transcript.map(s => "[" + s.start.toFixed(1) + "–" + s.end.toFixed(1) + "] " + s.text).join("\\n") + "\\n\\nProduce the reaction ad and brief now. Return ONLY the JSON object, no preamble." }  ] } }}'),
      options: {
        response: {
          response: {
            responseFormat: 'json',
          },
        },
        timeout: 120000,
      },
    },
    position: [4140, 450],
    retryOnFail: true,
    maxTries: 3,
    waitBetweenTries: 30000,
    continueOnFail: true,
  },
  output: [
    {
      content: [
        {
          type: 'text',
          text: '{"first_8_10s_snippet": {}, "reaction_ad_script": {}, "brief_fields": {}, "reasoning": ""}',
        },
      ],
    },
  ],
});

const parseBrief = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Parse Brief JSON',
    parameters: {
      mode: 'runOnceForEachItem',
      language: 'javaScript',
      jsCode: `const meta = $('Per-Video Loop').item.json;
const resp = $input.item.json;

const textBlocks = Array.isArray(resp.content) ? resp.content.filter(c => c.type === 'text').map(c => c.text) : [];
const raw = textBlocks.join('\\n');

const cleaned = raw.replace(/^\\s*\`\`\`(?:json)?\\s*/,'').replace(/\\s*\`\`\`\\s*$/,'').trim();

let brief;
try { brief = JSON.parse(cleaned); }
catch (e) { return { ...meta, parse_ok: false, parse_error: String(e), raw }; }

const req = ['first_8_10s_snippet', 'reaction_ad_script', 'brief_fields'];
const missing = req.filter(k => !(k in brief));
if (missing.length) return { ...meta, parse_ok: false, parse_error: 'missing: ' + missing.join(','), raw };

const fReq = ['request_title','important_notes','video_vision','detailed_script','product_placement','speaker_and_onscreen','tone','length','character_notes','reference_visual','constraints'];
const fMissing = fReq.filter(k => !(k in (brief.brief_fields || {})));
if (fMissing.length) return { ...meta, parse_ok: false, parse_error: 'brief_fields missing: ' + fMissing.join(','), raw };

return { ...meta, parse_ok: true, brief };`,
    },
    position: [4420, 450],
  },
  output: [{ parse_ok: true, brief: { brief_fields: {} } }],
});

const parseOk = ifElse({
  type: 'n8n-nodes-base.if',
  version: 2.3,
  config: {
    name: 'Parse OK?',
    parameters: {
      conditions: {
        options: {
          caseSensitive: true,
          leftValue: '',
          typeValidation: 'strict',
        },
        conditions: [
          {
            leftValue: expr('{{ $json.parse_ok }}'),
            rightValue: true,
            operator: {
              type: 'boolean',
              operation: 'equals',
            },
          },
        ],
        combinator: 'and',
      },
    },
    position: [4700, 450],
  },
});

const buildClickupPayload = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Build ClickUp Payload',
    parameters: {
      mode: 'runOnceForEachItem',
      language: 'javaScript',
      jsCode: `const FIELDS = {
  REQUEST_TITLE:       "11c19230-b887-4760-acb3-b29918b11a56",
  IMPORTANT_NOTES:     "2ca421d7-c8e4-438b-a27a-9e22cbe60bbf",
  VIDEO_VISION:        "442eb089-fcac-477e-a709-e440fa271224",
  DETAILED_SCRIPT:     "479f32ae-e29e-4a9f-827a-2bce13abb1bf",
  PRODUCT_PLACEMENT:   "1e78923c-a904-48b6-bd5d-cb6c6ecfd0be",
  SPEAKER_ONSCREEN:    "bd57a566-72f5-4103-a781-a989c7dc1d7b",
  TONE:                "94deb248-dd80-4507-8dd5-8622c7ad6aa1",
  LENGTH:              "70a22476-6a7a-4a6e-ba5b-cf25fa041faa",
  CHARACTER_NOTES:     "6893e221-fd85-416d-a778-3be02900ba41",
  REFERENCE_VISUAL:    "bfac0466-3fc9-4d01-841a-f7174b47ff9e",
  CONSTRAINTS:         "81584dbf-b7fc-4ea7-95ba-4bcf4fa6ea95"
};

const m = $input.item.json;
const b = m.brief;
const bf = b.brief_fields;

const date = new Date().toISOString().slice(0,10);
const taskName = "[Reaction Ad] " + m.niche + " — " + m.author + " — " + date;

const customFields = [
  { id: FIELDS.REQUEST_TITLE,     value: bf.request_title || taskName },
  { id: FIELDS.IMPORTANT_NOTES,   value: (bf.important_notes || '') + "\\n\\nSource: " + m.url + (m.truncated_note ? "\\n" + m.truncated_note : '') },
  { id: FIELDS.VIDEO_VISION,      value: bf.video_vision || '' },
  { id: FIELDS.DETAILED_SCRIPT,   value: bf.detailed_script || '' },
  { id: FIELDS.PRODUCT_PLACEMENT, value: bf.product_placement || '' },
  { id: FIELDS.SPEAKER_ONSCREEN,  value: bf.speaker_and_onscreen || '' },
  { id: FIELDS.TONE,              value: bf.tone || '' },
  { id: FIELDS.LENGTH,            value: bf.length || '' },
  { id: FIELDS.CHARACTER_NOTES,   value: bf.character_notes || '' },
  { id: FIELDS.REFERENCE_VISUAL,  value: bf.reference_visual || '' },
  { id: FIELDS.CONSTRAINTS,       value: bf.constraints || '' }
];

const due = new Date();
due.setHours(23, 59, 0, 0);

return {
  ...m,
  task_name: taskName,
  task_content: 'Source video: ' + m.url + '\\n\\nReaction ad script + beats attached as custom fields. Generated ' + new Date().toISOString() + '.',
  due_date_ms: due.getTime(),
  custom_fields_json: JSON.stringify(customFields)
};`,
    },
    position: [4980, 350],
  },
  output: [{ task_name: '…', custom_fields_json: '[]', due_date_ms: 0 }],
});

const clickupCreate = node({
  type: 'n8n-nodes-base.clickUp',
  version: 1,
  config: {
    name: 'Create ClickUp Brief',
    parameters: {
      resource: 'task',
      operation: 'create',
      authentication: 'accessToken',
      team: '90141085275',
      folderless: true,
      list: '901415428022',
      name: expr('{{ $json.mode === "test" ? ("[TEST] " + $json.task_name) : $json.task_name }}'),
      additionalFields: {
        assignees: ['63069131'],
        content: expr('{{ $json.task_content }}'),
        dueDate: expr('{{ $json.due_date_ms }}'),
        dueDateTime: true,
        status: 'to do',
        customFieldsJson: expr('{{ $json.custom_fields_json }}'),
      },
    },
    position: [5260, 350],
    retryOnFail: true,
    maxTries: 3,
    waitBetweenTries: 30000,
    continueOnFail: true,
  },
  output: [{ id: 'tsk123', url: 'https://app.clickup.com/t/tsk123' }],
});

const shouldLog = ifElse({
  type: 'n8n-nodes-base.if',
  version: 2.3,
  config: {
    name: 'Prod Mode?',
    parameters: {
      conditions: {
        options: {
          caseSensitive: true,
          leftValue: '',
          typeValidation: 'strict',
        },
        conditions: [
          {
            leftValue: expr('{{ $json.mode }}'),
            rightValue: 'prod',
            operator: {
              type: 'string',
              operation: 'equals',
            },
          },
        ],
        combinator: 'and',
      },
    },
    position: [5540, 300],
  },
});

const logDedupColumns = {
  mappingMode: 'defineBelow',
  value: {
    video_id: expr('{{ $json.video_id }}'),
    platform: expr('{{ $json.platform }}'),
    niche: expr('{{ $json.niche }}'),
    processed_at: expr('{{ $now.toISO() }}'),
    clickup_task_id: expr('{{ $("Create ClickUp Brief").item.json.id }}'),
    status: 'created',
  },
};

const logNeedsReviewColumns = {
  mappingMode: 'defineBelow',
  value: {
    video_id: expr('{{ $json.video_id }}'),
    platform: expr('{{ $json.platform }}'),
    niche: expr('{{ $json.niche }}'),
    failed_at: expr('{{ $now.toISO() }}'),
    reason: expr('{{ $json.parse_error }}'),
    raw_output: expr('{{ $json.raw }}'),
  },
};

const logDedup = node({
  type: 'n8n-nodes-base.googleSheets',
  version: 4.7,
  config: {
    name: 'Log Dedup Row',
    parameters: {
      resource: 'sheet',
      operation: 'append',
      documentId: {
        __rl: true,
        mode: 'id',
        value: '1kfXkUTkT-5cIVrCa2cbDwEGXxSPNr13nCIxv5goetdM',
      },
      sheetName: {
        __rl: true,
        mode: 'name',
        value: 'Log',
      },
      columns: logDedupColumns,
      options: {
        useAppend: true,
      },
    },
    position: [5820, 300],
  },
  output: [{ updatedRange: 'Log!A1:F1' }],
});

const logNeedsReview = node({
  type: 'n8n-nodes-base.googleSheets',
  version: 4.7,
  config: {
    name: 'Log Needs Review',
    parameters: {
      resource: 'sheet',
      operation: 'append',
      documentId: {
        __rl: true,
        mode: 'id',
        value: '1kfXkUTkT-5cIVrCa2cbDwEGXxSPNr13nCIxv5goetdM',
      },
      sheetName: {
        __rl: true,
        mode: 'name',
        value: 'needs_review',
      },
      columns: logNeedsReviewColumns,
      options: {
        useAppend: true,
      },
    },
    position: [4980, 600],
  },
  output: [{ updatedRange: 'needs_review!A1:F1' }],
});

const buildSummary = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Build Summary',
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: `const logs = $('Log Dedup Row').all().map(i => i.json).filter(Boolean);
const reviews = $('Log Needs Review').all().map(i => i.json).filter(Boolean);
const ytSkips = $('YT Skip (no transcript)').all().map(i => i.json).filter(Boolean);

const started = $('Filter Usable').all().map(i => i.json);
const byNicheByPlatform = {};
for (const s of started) {
  const k = s.niche + '|' + s.platform;
  byNicheByPlatform[k] = (byNicheByPlatform[k] || 0) + 1;
}

const createdTasks = logs.map(l => ({
  niche: l.niche, platform: l.platform, task_id: l.clickup_task_id,
  url: 'https://app.clickup.com/t/' + l.clickup_task_id
}));

const date = new Date().toISOString().slice(0,10);
const subject = 'Reaction Ads ' + date + ' — ' + createdTasks.length + ' briefs created, ' +
                (reviews.length + ytSkips.length) + ' skipped';

const lines = [];
lines.push('Niches processed:');
for (const niche of ['GLP-1','TRT','HRT']) {
  const yt = byNicheByPlatform[niche+'|youtube'] || 0;
  const tt = byNicheByPlatform[niche+'|tiktok'] || 0;
  lines.push('  ' + niche.padEnd(12) + ' YT ' + yt + '/3  TT ' + tt + '/3');
}
lines.push('');
lines.push('ClickUp tasks:');
for (const t of createdTasks) lines.push('  • ' + t.url);
if (reviews.length) {
  lines.push('');
  lines.push('Skipped (needs review):');
  for (const r of reviews) lines.push('  • ' + r.platform + ' ' + r.video_id + ' (' + r.niche + '): ' + r.reason);
}
if (ytSkips.length) {
  lines.push('');
  lines.push('Skipped (no YouTube captions):');
  for (const s of ytSkips) lines.push('  • ' + s.video_id + ' (' + s.niche + ')');
}

return [{ subject, body: lines.join('\\n') }];`,
    },
    position: [4420, 900],
  },
  output: [{ subject: '…', body: '…' }],
});

const sendSummary = node({
  type: 'n8n-nodes-base.gmail',
  version: 2.2,
  config: {
    name: 'Send Summary Email',
    parameters: {
      resource: 'message',
      operation: 'send',
      sendTo: 'max@maxwellmayes.com',
      subject: expr('{{ $json.subject }}'),
      emailType: 'text',
      message: expr('{{ $json.body }}'),
      options: {
        appendAttribution: false,
      },
    },
    position: [4700, 900],
  },
  output: [{ id: 'msg123' }],
});

export default workflow('reaction-ad-workflow', 'Reaction Ad — Daily')
  .add(dailyScheduleTrigger)
  .to(setRunMode)
  .add(testRunTrigger)
  .to(setRunMode)
  .add(setRunMode)
  .to(readProductsSheet.to(collectInputs.input(0)))
  .add(setRunMode)
  .to(readDedupLog.to(collectInputs.input(1)))
  .add(collectInputs)
  .to(buildQueryPlan.to(routeByPlatform))
  .add(routeByPlatform)
  .to(routeByPlatform.output(0).to(ytSearch.to(rankYouTube.to(ytTranscript.to(normalizeYtTranscript.to(ytHasTranscript.onTrue(mergeDiscovery.input(0))))))))
  .add(ytHasTranscript)
  .to(ytHasTranscript.onFalse(ytSkipNoTranscript.to(mergeDiscovery.input(1))))
  .add(routeByPlatform)
  .to(routeByPlatform.output(1).to(tkSearch.to(rankTikTok.to(downloadTkMp4.to(whisperTk.to(normalizeWhisperTt.to(mergeDiscovery.input(2))))))))
  .add(mergeDiscovery)
  .to(filterUsable)
  .to(perVideoLoop)
  .add(perVideoLoop)
  .to(perVideoLoop.onEachBatch(callClaude.to(parseBrief.to(parseOk))))
  .add(parseOk)
  .to(parseOk.onTrue(buildClickupPayload.to(clickupCreate.to(shouldLog.onTrue(logDedup.to(nextBatch(perVideoLoop)))))))
  .add(shouldLog)
  .to(shouldLog.onFalse(nextBatch(perVideoLoop)))
  .add(parseOk)
  .to(parseOk.onFalse(logNeedsReview.to(nextBatch(perVideoLoop))))
  .add(perVideoLoop)
  .to(perVideoLoop.onDone(buildSummary.to(sendSummary)));
