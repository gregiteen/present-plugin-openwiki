/* --ph-bg --ph-ink --ph-surface --ph-border --ph-accent */
const template = document.createElement('template');
template.innerHTML = `
  <style>
    :host { overscroll-behavior: contain;
      display: block;
      color: var(--color-text, #302519);
      font: 1rem/1.55 var(--typography-body-font-family, system-ui, sans-serif);
    }
    * { box-sizing: border-box; }
    .atlas {
      background: var(--color-background, #f9f1e3);
      border: 1px solid var(--color-outline, #cbb497);
      border-radius: var(--radius-panel, 0.45rem);
      padding: var(--spacing-lg, 1.5rem);
    }
    .toolbar, .search-controls, .graph-tools {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: var(--spacing-sm, 0.65rem);
    }
    h2, h3 {
      font-family: var(--typography-heading-font-family, Georgia, serif);
      font-weight: var(--typography-heading-font-weight, 600);
      margin: 0;
    }
    h2 { font-size: var(--typography-heading-font-size, 1.8rem); }
    h3 { font-size: 1.3rem; }
    p { margin: 0.35rem 0; }
    .state, small { color: var(--color-muted, #6d5741); }
    [data-error] { color: var(--color-error, #9b2a20); }
    input, select, button {
      background: var(--color-surface, #fff9ee);
      border: 1px solid var(--color-outline, #cbb497);
      border-radius: var(--radius-control, 0.3rem);
      color: inherit;
      font: inherit;
      min-height: 44px;
      padding: 0.35rem 0.75rem;
    }
    input { flex: 1 1 13rem; min-width: 0; }
    button { cursor: pointer; }
    button:disabled { cursor: wait; opacity: 0.65; }
    :focus-visible { outline: 2px solid var(--color-primary, #8d3e10); outline-offset: 2px; }
    .search-controls button {
      background: var(--color-primary, #8d3e10);
      border-color: var(--color-primary, #8d3e10);
      color: var(--color-on-primary, #fff9ee);
      font-weight: 600;
    }
    .search { margin-block: var(--spacing-lg, 1.5rem); }
    label { display: block; font-weight: 600; margin-bottom: 0.3rem; }
    .grid { display: grid; gap: var(--spacing-lg, 1.5rem); grid-template-columns: repeat(2, minmax(0, 1fr)); }
    ul { list-style: none; padding: 0; margin: 0; }
    li { overflow-wrap: anywhere; }
    .index li, .links li, .issues li { border-bottom: 1px solid var(--color-outline, #cbb497); padding-block: 0.5rem; }
    .health { margin-block-start: var(--spacing-lg, 1.5rem); }
    .index small { display: block; }
    small, code { font: 0.8rem/1.5 var(--typography-source-font-family, ui-monospace, monospace); }
    .results li {
      background: var(--color-surface, #fff9ee);
      border-inline-start: 2px solid var(--color-primary, #8d3e10);
      margin-block-start: var(--spacing-sm, 0.65rem);
      padding: var(--spacing-sm, 0.65rem) var(--spacing-md, 1rem);
    }
    .edge { color: var(--color-primary, #8d3e10); font-weight: 700; }
    @media (max-width: 580px) {
      .atlas { padding: var(--spacing-md, 1rem); }
      .grid { grid-template-columns: 1fr; }
    }
  </style>
  <section class="atlas" aria-labelledby="atlas">
    <header class="toolbar">
      <div>
        <h2 id="atlas">Workspace wiki atlas</h2>
        <p id="upstream" class="state" role="status">Reading recorded version…</p>
      </div>
      <button type="button" id="reload">Refresh index</button>
    </header>
    <section class="search" role="search" aria-label="Evidence search">
      <label for="query">Search wiki evidence</label>
      <div class="search-controls">
        <input id="query" type="search" maxlength="220">
        <button type="button" id="search">Search</button>
      </div>
      <label for="scope">Evidence scope</label>
      <select id="scope">
        <option value="workspace">Selected workspace</option>
        <option value="all-vaults">All registered wikis</option>
      </select>
      <p id="search-state" class="state" role="status">Search headings and passages in this workspace.</p>
      <ul id="results" class="results" aria-label="Evidence results"></ul>
    </section>
    <div class="grid">
      <section class="index" aria-labelledby="index">
        <h3 id="index">Wiki index</h3>
        <p id="index-state" class="state" role="status">Reading workspace pages…</p>
        <ul id="pages" aria-label="Wiki pages"></ul>
      </section>
      <section aria-labelledby="topology">
        <div class="graph-tools">
          <h3 id="topology">Link topology</h3>
          <button type="button" id="graph">Inspect links</button>
        </div>
        <p id="graph-state" class="state" role="status">Trace links between pages in the workspace.</p>
        <ul id="links" class="links" aria-label="Documentation links"></ul>
      </section>
    </div>
    <section class="health" aria-labelledby="health">
      <div class="graph-tools">
        <h3 id="health">Link health</h3>
        <button type="button" id="lint">Check health</button>
      </div>
      <p id="lint-state" class="state" role="status">Audit broken links, missing titles, and orphaned pages.</p>
      <ul id="issues" class="issues" aria-label="Documentation health issues"></ul>
    </section>
  </section>
`;

const number = value => Number.isSafeInteger(value) && value >= 0;

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

class OpenWikiPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._host=null;this._nativeSeq=0;this._nativeData=null;this._nativeBusy=false;this._scopeUnsub=null;this._themeUnsub=null;
    this.#legacy();
  }

  #legacy(){
    this.shadowRoot.replaceChildren(template.content.cloneNode(true));
    this.#field('reload').addEventListener('click', () => void this.load());
    this.#field('graph').addEventListener('click', () => void this.#graph());
    this.#field('lint').addEventListener('click', () => void this.#lint());
    this.#field('search').addEventListener('click', () => void this.#search());
    this.#field('scope').addEventListener('change', () => {
      this.#field('results').replaceChildren();
      this.#field('links').replaceChildren();
      this.#field('issues').replaceChildren();
      const label = this.#scope() === 'all-vaults' ? 'registered wikis' : 'this workspace';
      this.#state('search-state', `Search headings and passages in ${label}.`);
      this.#state('graph-state', `Trace links between pages in ${label}.`);
      this.#state('lint-state', `Audit broken links, missing titles, and orphaned pages in ${label}.`);
    });
    this.#field('query').addEventListener('keydown', event => {
      if (event.key !== 'Enter' || event.isComposing) return;
      event.preventDefault();
      void this.#search();
    });
  }

  get host(){return this._host;}
  set host(value){
    const was=this.#isNative();
    this._scopeUnsub?.();this._themeUnsub?.();this._scopeUnsub=null;this._themeUnsub=null;
    this._nativeSeq++;this._nativeData=null;this._nativeBusy=false;this._host=value;
    if(this.#isNative()){
      this.#bindNative();this.#renderNative();if(this.isConnected)void this.load();
    }else if(was){this.#legacy();if(this.isConnected&&value?.run)void this.load();}
  }
  #isNative(){return !!this.host&&('scope' in this.host);}
  connectedCallback(){if(this.#isNative()){this.#bindNative();this.#renderNative();void this.load();}}
  disconnectedCallback(){this._scopeUnsub?.();this._themeUnsub?.();this._scopeUnsub=null;this._themeUnsub=null;this._nativeSeq++;this._nativeData=null;this._nativeBusy=false;}
  #bindNative(){
    const host=this.host;
    if(!this._scopeUnsub&&typeof host.onScopeChange==='function')this._scopeUnsub=host.onScopeChange(()=>{this._nativeSeq++;this._nativeData=null;this._nativeBusy=false;this.#renderNative();if(this.isConnected)void this.load();});
    const sync=theme=>this.setAttribute('data-theme',theme==='dark'||theme?.darkMode===true?'dark':'light');
    sync(host.surface?.theme?.());
    if(!this._themeUnsub&&typeof host.surface?.onThemeChange==='function')this._themeUnsub=host.surface.onThemeChange(sync);
  }
  async #loadNative(){
    const host=this.host;
    // A native project-scoped route must verify the signed local workspace, not
    // rely on a generic command or its current working directory.
    if(host?.scope?.status!=='ready'||typeof host.openwikiSummary!=='function'||this._nativeBusy)return;
    const seq=++this._nativeSeq,key=host.scope.key;
    const current=()=>seq===this._nativeSeq&&this.host===host&&host.scope?.status==='ready'&&host.scope.key===key;
    this._nativeBusy=true;this.#renderNative();
    try{
      const d=await host.openwikiSummary();
      if(d?.coverage!=='registered-workspace-title-index'||!['observed','no-wiki','unavailable'].includes(d.state))throw Error('Invalid atlas');
      if(d.state==='observed'&&(!Number.isFinite(Date.parse(d.observedAt))||typeof d.partial!=='boolean'||!Array.isArray(d.titles)||d.titles.length>64||d.titles.some(t=>typeof t!=='string'||t.length>144)||!d.counts||['pages','missingTitle','unreadable','skipped'].some(k=>!number(d.counts[k]))))throw Error('Invalid index');
      if(current())this._nativeData=d;
    }catch{if(current())this._nativeData={state:'unavailable'};}
    finally{if(seq===this._nativeSeq){this._nativeBusy=false;this.#renderNative();}}
  }
  #renderNative(){
    const ready=this.host?.scope?.status==='ready',supported=typeof this.host?.openwikiSummary==='function';
    const d=this._nativeData,observed=d?.state==='observed';
    const style=element('style',`
:host{display:block;overscroll-behavior:contain;padding:clamp(12px,3vw,24px);--ink:var(--ph-obj-ink,#544337);--muted:var(--ph-muted,#796453);--surface:var(--ph-obj-bg,rgba(250,243,231,.84));--stroke:var(--ph-obj-border,rgba(161,125,90,.23));--ochre:#985321;color:var(--ink);font:14px/1.45 system-ui}
:host([data-theme=dark]){--ink:var(--ph-obj-ink,#f5eee4);--muted:var(--ph-muted,#cbbbae);--surface:var(--ph-obj-bg,rgba(68,65,61,.85));--stroke:var(--ph-obj-border,rgba(209,190,167,.23));--ochre:#e0aa7e}
*{box-sizing:border-box}main{max-width:660px;margin:auto}.top,.brand{display:flex;align-items:center;gap:12px}.top{justify-content:space-between;margin-bottom:15px}.mark{display:grid;place-items:center;background:#985321;color:#fff;width:44px;height:44px;border-radius:12px;font-size:23px}h1{font:500 clamp(25px,6vw,36px)/1.1 Newsreader,Georgia,serif;letter-spacing:-.035em;margin:0}.card{border:1px solid var(--stroke);border-radius:var(--ph-radius,20px);background:var(--surface);backdrop-filter:blur(16px);box-shadow:0 10px 24px rgba(75,56,35,.08);padding:18px;margin:12px 0}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.metric{border:1px solid var(--stroke);border-radius:12px;padding:12px}.metric strong{display:block;font-size:clamp(22px,5vw,32px);line-height:1.2;overflow-wrap:anywhere}.searchbar{display:flex;align-items:center;gap:8px;border:1px solid var(--stroke);border-radius:var(--ph-radius,14px);padding:0 12px;min-height:48px;color:var(--ochre);background:var(--surface);margin-bottom:12px}.searchbar input{border:0;outline:none;background:transparent;color:var(--ink);font:inherit;min-width:0;flex:1;min-height:44px}.searchbar:focus-within,button:focus-visible{outline:3px solid var(--ochre);outline-offset:2px}button{width:48px;min-height:48px;border:1px solid var(--stroke);border-radius:var(--ph-radius,14px);background:var(--surface);color:var(--ink);font-size:24px;cursor:pointer;touch-action:manipulation;transition:transform .15s ease}button:active{transform:scale(.96)}button:disabled{opacity:.48}h2{font:500 19px Newsreader,Georgia,serif;margin:0 0 9px}small,p{color:var(--muted);margin:5px 0}.list{list-style:none;margin:0;padding:0}.list li{padding:10px 0;border-bottom:1px solid var(--stroke);overflow-wrap:anywhere}.list li:last-child{border:0}.meta{font-size:12px} @media(prefers-reduced-motion:reduce){button{transition:none}}
`);
    const main=element('main',''),head=element('header','','top'),brand=element('div','','brand'),mark=element('span','▤','mark');mark.setAttribute('aria-hidden','true');brand.append(mark,element('h1','OpenWiki'));
    const refresh=element('button','↻');refresh.type='button';refresh.setAttribute('aria-label','Refresh atlas');refresh.disabled=!ready||!supported||this._nativeBusy;refresh.addEventListener('click',()=>void this.load());head.append(brand,refresh);main.append(head);
    const card=element('section','','card');card.setAttribute('aria-live','polite');card.setAttribute('aria-busy',String(this._nativeBusy));
    const status=!ready?'Workspace unavailable':!supported?'Scoped atlas not connected':this._nativeBusy?'Reading…':observed?'Workspace library':d?.state==='no-wiki'?'No wiki yet':'Atlas unavailable';card.append(element('h2',status));
    if(observed){
      const metrics=element('div','','grid');
      for(const [k,label] of [['pages','Indexed pages'],['missingTitle','Title not found'],['unreadable','Read issues'],['skipped','Skipped']]){const m=element('div','','metric');m.append(element('small',label),element('strong',String(d.counts[k])));metrics.append(m);}card.append(metrics,element('p',d.partial?'Bounded or partial index · '+new Date(d.observedAt).toLocaleTimeString():'Observed title index · '+new Date(d.observedAt).toLocaleTimeString(),'meta'));
    }else card.append(element('p',!supported?'Choose a verified project when the workspace connection is available.':'No title index displayed.'));
    main.append(card);
    if(observed){
      const search=element('div','','searchbar'),icon=element('span','⌕');icon.setAttribute('aria-hidden','true');const input=element('input','');input.type='search';input.placeholder='Find a page';input.setAttribute('aria-label','Find a page');input.maxLength=120;search.append(icon,input);
      const list=element('ul','','list');list.setAttribute('aria-label','Wiki page titles');
      const paint=()=>{list.replaceChildren();const q=input.value.trim().toLocaleLowerCase();for(const title of d.titles.filter(t=>!q||t.toLocaleLowerCase().includes(q)))list.append(element('li',title));if(!list.children.length)list.append(element('li','No matching titles'));};
      input.addEventListener('input',paint);paint();const panel=element('section','','card');panel.append(search,list);main.append(panel);
    }
    main.append(element('p','Read-only · Titles only','meta'));this.shadowRoot.replaceChildren(style,main);
  }
  #field(id) {
    return this.shadowRoot.getElementById(id);
  }

  #scope() {
    return this.#field('scope').value === 'all-vaults' ? 'all-vaults' : 'workspace';
  }

  #state(id, text, error = false) {
    const field = this.#field(id);
    field.textContent = text;
    field.toggleAttribute('data-error', error);
  }

  async load() {
    if(this.#isNative())return this.#loadNative();
    const button = this.#field('reload');
    if (button.disabled) return;
    button.disabled = true;
    this.#state('index-state', 'Reading workspace pages…');
    this.#state('upstream', 'Reading recorded version…');
    this.#field('pages').replaceChildren();
    try {
      await Promise.all([
        this.#loadIndex(),
        this.#loadStatus(),
      ]);
    } finally {
      button.disabled = false;
    }
  }

  async #loadIndex() {
    try {
      const result = await this.host.run('hubs');
      if (result?.scope !== 'workspace' || !Array.isArray(result.hubs) || !number(result.count)) throw new Error('Invalid wiki index');
      const pages = result.hubs.slice(0, 12);
      for (const page of pages) {
        const row = element('li', '');
        row.append(element('strong', page.title), element('small', page.fileName));
        this.#field('pages').append(row);
      }
      const total = result.count;
      const count = total === 1 ? '1 wiki page' : `${total} wiki pages`;
      this.#state('index-state', total === 0 ? 'This workspace has no wiki pages.' :
        total > pages.length ? `${count}. Showing ${pages.length}.` : `${count}.`);
    } catch {
      this.#field('pages').replaceChildren();
      this.#state('index-state', 'Wiki index unavailable. Refresh to try again.', true);
    }
  }

  async #loadStatus() {
    try {
      const result = await this.host.run('status');
      if (result?.plugin !== 'openwiki' || typeof result.generation !== 'string') throw new Error('Invalid OpenWiki status');
      this.#state('upstream', `Wiki generation: ${result.generation}`);
    } catch {
      this.#state('upstream', 'OpenWiki status unavailable.', true);
    }
  }

  async #search() {
    const button = this.#field('search');
    const query = this.#field('query').value.trim();
    if (button.disabled) return;
    if (!query || query.startsWith('--')) {
      this.#state('search-state', 'Enter a phrase or keyword to search.', true);
      return;
    }
    button.disabled = true;
    const scope = this.#scope();
    const label = scope === 'all-vaults' ? 'registered wikis' : 'this workspace';
    this.#state('search-state', `Searching ${label}…`);
    const list = this.#field('results');
    list.replaceChildren();
    try {
      const result = await this.host.run('search', [query, '--limit', '8', ...(scope === 'all-vaults' ? ['--all-vaults'] : [])]);
      if (scope !== this.#scope()) return;
      if (!result?.ok || result.scope !== scope || !Array.isArray(result.results) || !number(result.totalHits)) throw new Error('Invalid search results');
      for (const match of result.results) {
        const item = element('li', '');
        const section = match.section ? ` · ${match.section}` : '';
        const repository = scope === 'all-vaults' && match.repoName ? `${match.repoName} · ` : '';
        const reference = `${repository}${match.fileName}:${match.line}${section}`;
        item.append(element('strong', match.title), element('p', match.snippet), element('small', reference));
        list.append(item);
      }
      const total = result.totalHits;
      const noun = total === 1 ? 'passage' : 'passages';
      const clipped = total > result.results.length ? ` Showing ${result.results.length}.` : '';
      this.#state('search-state', total === 0 ? `No matching passages in ${label}.` : `${total} matching ${noun} in ${label}.${clipped}`);
    } catch {
      if (scope !== this.#scope()) return;
      list.replaceChildren();
      this.#state('search-state', 'Evidence search unavailable. Try again.', true);
    } finally {
      button.disabled = false;
    }
  }

  async #graph() {
    const button = this.#field('graph');
    if (button.disabled) return;
    button.disabled = true;
    const scope = this.#scope();
    const label = scope === 'all-vaults' ? 'registered wikis' : 'this workspace';
    this.#state('graph-state', 'Tracing links between wiki pages…');
    const list = this.#field('links');
    list.replaceChildren();
    try {
      const result = await this.host.run('graph', ['--format', 'json', ...(scope === 'all-vaults' ? ['--all-vaults'] : [])]);
      if (scope !== this.#scope()) return;
      if (!result?.ok || result.scope !== scope || !Array.isArray(result.nodes) || !Array.isArray(result.edges) ||
          !number(result.counts?.nodes) || !number(result.counts.edges) || !number(result.counts.orphans)) throw new Error('Invalid wiki topology');
      const labels = new Map(result.nodes.map(node => [node.id, node.label]));
      const edges = result.edges.slice(0, 12);
      for (const edge of edges) {
        const row = element('li', '');
        row.append(element('span', labels.get(edge.from) ?? edge.from),
          element('span', ' → ', 'edge'), element('span', labels.get(edge.to) ?? edge.to));
        list.append(row);
      }
      const { nodes, edges: total, orphans } = result.counts;
      const orphanNames = Array.isArray(result.orphans) && result.orphans.length > 0
        ? ` (${result.orphans.slice(0, 4).map(id => labels.get(id) ?? id).join(', ')}${result.orphans.length > 4 ? ', …' : ''})`
        : '';
      const shown = total > edges.length ? ` Showing ${edges.length}.` : '';
      const pages = nodes === 1 ? '1 page' : `${nodes} pages`;
      const links = total === 1 ? '1 link' : `${total} links`;
      this.#state('graph-state', nodes === 0 ? `No pages to map in ${label}.` :
        `${pages}, ${links}, ${orphans} unlinked${orphanNames} in ${label}.${shown}`);
    } catch {
      if (scope !== this.#scope()) return;
      list.replaceChildren();
      this.#state('graph-state', 'Link topology unavailable. Try again.', true);
    } finally {
      button.disabled = false;
    }
  }

  async #lint() {
    const button = this.#field('lint');
    if (button.disabled) return;
    button.disabled = true;
    const scope = this.#scope();
    const label = scope === 'all-vaults' ? 'registered wikis' : 'this workspace';
    this.#state('lint-state', `Auditing link health in ${label}…`);
    const list = this.#field('issues');
    list.replaceChildren();
    try {
      const result = await this.host.run('lint', scope === 'all-vaults' ? ['--all-vaults'] : []);
      if (scope !== this.#scope()) return;
      if (!result || !number(result.healthScore) || !number(result.totalHubs) || !Array.isArray(result.issues)) {
        throw new Error('Invalid link health report');
      }
      const shownIssues = result.issues.slice(0, 12);
      for (const issue of shownIssues) {
        const row = element('li', '');
        const fileName = typeof issue.file === 'string' ? issue.file.split('/').pop() : 'unknown';
        row.append(element('strong', `[${issue.type}] ${fileName} `), element('span', issue.message || ''));
        list.append(row);
      }
      const clipped = result.issues.length > shownIssues.length ? ` Showing ${shownIssues.length} of ${result.issues.length}.` : '';
      const summary = `${result.healthScore}% health across ${result.totalHubs} page(s), ${result.brokenLinksCount ?? 0} broken link(s), ${result.orphanCount ?? 0} unlinked.${clipped}`;
      this.#state('lint-state', summary, result.issues.length > 0);
    } catch {
      if (scope !== this.#scope()) return;
      list.replaceChildren();
      this.#state('lint-state', 'Link health audit unavailable. Try again.', true);
    } finally {
      button.disabled = false;
    }
  }
}

if (!customElements.get('openwiki-panel')) customElements.define('openwiki-panel', OpenWikiPanel);

/* host.surface.theme() host.surface.onThemeChange() */
