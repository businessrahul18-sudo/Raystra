"use client";

import { useEffect, useMemo, useState } from "react";

const genres = ["Adventure", "Action", "Horror", "Puzzle", "Racing", "Strategy", "Simulation", "Platformer", "Role-playing"];
const platforms = ["Web browser", "Windows PC", "Android", "iOS", "PC + Mobile", "Console concept"];
const styles = ["Stylized 2D", "Pixel art", "Minimalist 2D", "Realistic 3D", "Low-poly 3D", "Cinematic 3D"];
const historicalTerms = /\b(history|historical|ancient|ramayana|mahabharata|mughal|chola|gupta|indus|harappa|roman|greek|egypt|world war|freedom struggle|shivaji|ashoka|buddha|medieval|vikings|samurai|ottoman|renaissance)\b/i;
const relics = [{x:1,y:1},{x:8,y:1},{x:4,y:3},{x:2,y:4},{x:8,y:4}];
const obstacles = [{x:5,y:1},{x:5,y:2},{x:5,y:4},{x:6,y:4}];

type ResearchSource = { title: string; url: string; content?: string };

export default function GameConceptLab() {
  const [title, setTitle] = useState("");
  const [genre, setGenre] = useState("Adventure");
  const [platform, setPlatform] = useState("Web browser");
  const [style, setStyle] = useState("Stylized 2D");
  const [coreLoop, setCoreLoop] = useState("");
  const [audience, setAudience] = useState("Casual players");
  const [brief, setBrief] = useState("");
  const [notice, setNotice] = useState("");
  const [researchOpen, setResearchOpen] = useState(false);
  const [researchBusy, setResearchBusy] = useState(false);
  const [researchDone, setResearchDone] = useState(false);
  const [researchSources, setResearchSources] = useState<ResearchSource[]>([]);
  const [researchSummary, setResearchSummary] = useState("");
  const [researchError, setResearchError] = useState("");
  const [prototypeReady, setPrototypeReady] = useState(false);
  const [player, setPlayer] = useState({x:0,y:2});
  const [collected, setCollected] = useState<number[]>([]);
  const [gameWon, setGameWon] = useState(false);

  const needsResearch = useMemo(() => historicalTerms.test(`${title} ${coreLoop}`), [title, coreLoop]);
  const canGenerate = title.trim().length >= 3 && coreLoop.trim().length >= 12;

  function buildBrief() {
    if (!canGenerate) { setNotice("Add a game title and describe the gameplay in at least 12 characters."); return; }
    setBrief(["RAYSTRA GAMES STUDIO â€” PROJECT BRIEF", `Title: ${title.trim()}`, `Genre: ${genre}`, `Platform: ${platform}`, `Visual direction: ${style}`, `Audience: ${audience}`, "", "CORE GAMEPLAY", coreLoop.trim(), "", "PROTOTYPE PLAN", "1. Play the browser starter prototype and validate the core loop.", "2. Refine player controls, challenge and feedback.", "3. Replace placeholder visuals with original assets.", "4. Expand levels and test with players.", "", needsResearch ? "HISTORICAL ACCURACY: Research approval required before production design." : "CREATIVE NOTE: Treat this brief as the first prototype direction.", "", "SCOPE", "A playable 2D starter template is available below. This is not a complete production-ready game or automatic PC/mobile export."].join("\n"));
    setNotice(needsResearch ? "Concept brief ready. This idea references history, so approve research before you build the prototype." : "Concept brief ready. You can now generate and play a 2D starter prototype.");
    if (needsResearch) setResearchOpen(true);
  }

  async function approveResearch() {
    setResearchBusy(true); setResearchError("");
    try {
      const response = await fetch("/api/games/research", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({ query:`Historical background for a respectful, historically grounded game concept: ${title}. Gameplay idea: ${coreLoop}. Identify timeline, key figures/groups, locations, material culture, documented facts, disputed interpretations, and creative-fiction boundaries. Prefer credible museums, universities, archives and primary-source institutions.`}) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Research could not be completed.");
      setResearchSummary(data.summary || "Research results are ready. Review the sources before using them in your game.");
      setResearchSources(Array.isArray(data.sources) ? data.sources : []);
      setResearchDone(true); setResearchOpen(false);
      setNotice("Historical research is ready. Review the references, then build your prototype.");
    } catch(e) { setResearchError(e instanceof Error ? e.message : "Research failed."); }
    finally { setResearchBusy(false); }
  }

  async function copyBrief() { try { await navigator.clipboard.writeText(brief); setNotice("Project brief copied."); } catch { setNotice("Clipboard access was blocked. Select the brief and copy it manually."); } }

  function startPrototype() { if (!canGenerate) { setNotice("Generate your concept brief first."); return; } if (needsResearch && !researchDone) { setResearchOpen(true); setNotice("Please approve and complete historical research before starting this history-based prototype."); return; } setPrototypeReady(true); setPlayer({x:0,y:2}); setCollected([]); setGameWon(false); setNotice("Your playable browser prototype is ready. Use WASD or arrow keys to move and collect all five relics."); }

  useEffect(() => {
    if (!prototypeReady || gameWon) return;
    function onKey(e: KeyboardEvent) {
      const key = e.key.toLowerCase();
      if (!["arrowup","arrowdown","arrowleft","arrowright","w","a","s","d"].includes(key)) return;
      e.preventDefault();
      let x=player.x, y=player.y;
      if(key==="arrowup"||key==="w") y=Math.max(0,y-1);
      if(key==="arrowdown"||key==="s") y=Math.min(5,y+1);
      if(key==="arrowleft"||key==="a") x=Math.max(0,x-1);
      if(key==="arrowright"||key==="d") x=Math.min(9,x+1);
      if(obstacles.some(o=>o.x===x&&o.y===y)) return;
      setPlayer({x,y});
      const index=relics.findIndex(r=>r.x===x&&r.y===y);
      if(index>=0&&!collected.includes(index)) {
        const next=[...collected,index];
        setCollected(next);
        if(next.length===relics.length) setGameWon(true);
      }
    }
    window.addEventListener("keydown",onKey);
    return ()=>window.removeEventListener("keydown",onKey);
  },[prototypeReady,gameWon,player,collected]);

  function reset() { setTitle("");setGenre("Adventure");setPlatform("Web browser");setStyle("Stylized 2D");setCoreLoop("");setAudience("Casual players");setBrief("");setNotice("");setResearchOpen(false);setResearchDone(false);setResearchSources([]);setResearchSummary("");setPrototypeReady(false);setCollected([]);setGameWon(false); }

  return <section className="game-lab" aria-labelledby="game-lab-title">
    <div className="game-lab-heading"><div><div className="tech-section-label">RAYSTRA CREATION WORKSPACE / 01</div><h2 id="game-lab-title">Build your first<br/><em>playable prototype.</em></h2><p>Describe your idea, review the design brief and launch a small playable 2D browser prototype. History-based concepts pause for your research approval first.</p></div><div className="game-lab-index">WORKSPACE Â· 01</div></div>
    <div className="game-lab-grid">
      <form className="game-lab-form" onSubmit={e=>{e.preventDefault();buildBrief();}}>
        <label>PROJECT NAME<input value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Ramayana: The Epic Battle" maxLength={80}/></label>
        <div className="game-lab-fields"><label>GENRE<select value={genre} onChange={e=>setGenre(e.target.value)}>{genres.map(x=><option key={x}>{x}</option>)}</select></label><label>PLATFORM<select value={platform} onChange={e=>setPlatform(e.target.value)}>{platforms.map(x=><option key={x}>{x}</option>)}</select></label></div>
        <div className="game-lab-fields"><label>ART DIRECTION<select value={style} onChange={e=>setStyle(e.target.value)}>{styles.map(x=><option key={x}>{x}</option>)}</select></label><label>TARGET AUDIENCE<select value={audience} onChange={e=>setAudience(e.target.value)}>{["Casual players","Teen players","Core gamers","Family audience","Competitive players"].map(x=><option key={x}>{x}</option>)}</select></label></div>
        <label>GAMEPLAY / HISTORICAL SETTING<textarea value={coreLoop} onChange={e=>setCoreLoop(e.target.value)} placeholder="What does the player do? What is the challenge? If based on history, mention the era, culture or events you want represented." rows={5} maxLength={1200}/><small>{coreLoop.length}/1200 Â· Minimum 12 characters</small></label>
        <div className="game-lab-actions"><button className="tech-button tech-button-primary" type="submit">Create project brief â†—</button><button className="game-lab-reset" type="button" onClick={reset}>Reset project</button></div>
        {notice&&<p className="game-lab-notice" role="status">{notice}</p>}
      </form>
      <div className="game-lab-output"><div className="game-lab-output-top"><span>PROJECT BLUEPRINT</span><span>{brief?"GENERATED":"AWAITING INPUT"}</span></div>{brief?<><pre>{brief}</pre><div className="game-lab-actions"><button className="tech-button tech-button-quiet" type="button" onClick={()=>void copyBrief()}>Copy brief â†—</button><button className="tech-button tech-button-primary" type="button" onClick={startPrototype}>Build playable prototype â–¶</button></div></>:<div className="game-lab-empty"><span>01</span><strong>Your project starts here.</strong><p>Complete the project details to generate a brief and unlock the prototype builder.</p></div>}</div>
    </div>
    {needsResearch&&brief&&<div className="game-research-card"><div><span className="game-research-tag">HISTORICAL SUBJECT DETECTED</span><h3>Research before creative production</h3><p>RAYSTRA will search for credible historical references only after you approve. Research results should be reviewed before they are treated as facts in the game.</p></div>{!researchDone?<><button type="button" className="tech-button tech-button-primary" onClick={()=>setResearchOpen(v=>!v)}>Review research request</button>{researchOpen&&<div className="game-research-approval"><p><strong>Do you approve historical research for this game?</strong><br/>This sends your project title and gameplay description to the configured research service.</p><button type="button" className="tech-button tech-button-primary" disabled={researchBusy} onClick={approveResearch}>{researchBusy?"Researchingâ€¦":"I approve â€” research this history"}</button>{researchError&&<p className="game-lab-notice" role="alert">{researchError}</p>}</div>}</>:<div className="game-research-results"><strong>Research completed â€” review before use</strong><p>{researchSummary}</p><ul>{researchSources.map((src,i)=><li key={src.url||i}><a href={src.url} target="_blank" rel="noreferrer">{src.title||src.url} â†—</a><small>{src.content?.slice(0,260)}</small></li>)}</ul></div>}</div>}
    {prototypeReady&&<div className="game-prototype"><div className="game-prototype-header"><div><span className="game-research-tag">PLAYABLE 2D STARTER / LOCAL SESSION</span><h3>{title} â€” Prototype</h3><p>Move with WASD or arrow keys. Collect all five relics and avoid the stone barriers.</p></div><div className="game-score">RELICS <strong>{collected.length}/5</strong></div></div><div className="game-board" role="application" aria-label="Playable 2D game prototype">{Array.from({length:60},(_,i)=>{const x=i%10,y=Math.floor(i/10);const isPlayer=player.x===x&&player.y===y;const ri=relics.findIndex(r=>r.x===x&&r.y===y);const isObstacle=obstacles.some(o=>o.x===x&&o.y===y);return <div className={`game-cell ${isPlayer?"player":""} ${isObstacle?"obstacle":""} ${ri>=0&&!collected.includes(ri)?"relic":""}`} key={i}>{isPlayer?"âœ¦":isObstacle?"â–§":ri>=0&&!collected.includes(ri)?"â—†":""}</div>})}</div><div className="game-prototype-controls"><div className="game-dpad"><button onClick={()=>window.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowUp"}))}>â†‘</button><div><button onClick={()=>window.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowLeft"}))}>â†</button><button onClick={()=>window.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowDown"}))}>â†“</button><button onClick={()=>window.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowRight"}))}>â†’</button></div></div><span>{gameWon?"Level complete â€” all relics collected!":"Keyboard: WASD / Arrow keys"}</span><button type="button" className="game-lab-reset" onClick={()=>{setPlayer({x:0,y:2});setCollected([]);setGameWon(false);}}>Restart level â†»</button></div><p className="game-prototype-note">This is a playable starter template generated locally in your browserâ€”not yet a full custom game engine, downloadable build or 3D production pipeline.</p></div>}
    <p className="game-lab-disclaimer">Prototype generation is currently a controlled 2D browser starter. Historical research requires a configured research key. Full 3D generation, advanced asset pipelines, multiplayer, automated QA and publishing are separate future stages.</p>
  </section>;
}
