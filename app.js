/**
 * 智识志 · INTELLIGENCE JOURNAL
 * Pure Vanilla JavaScript Client Application
 * Strict Security: ZERO innerHTML, ZERO eval, Strict DOM node construction
 */

(function () {
  'use strict';

  // Application State
  const state = {
    site: null,
    categories: [],
    articles: [],
    categoryMap: new Map(),
    articleMap: new Map(),
    activeCategory: 'all',
    searchQuery: '',
    activeArticleSlug: null,
    currentPage: 'home', // 'home' | 'article' | 'about' | 'empty' | 'error'
    lastListQuery: { category: 'all', q: '' }
  };

  // Cached DOM Elements
  const dom = {
    mainContent: document.getElementById('main-content'),
    brandLink: document.getElementById('brand-link'),
    brandTagline: document.getElementById('brand-tagline'),
    navCategories: document.getElementById('nav-categories'),
    navAboutBtn: document.getElementById('nav-about-btn'),
    searchForm: document.getElementById('search-form'),
    searchInput: document.getElementById('search-input'),
    searchClearBtn: document.getElementById('search-clear-btn'),
    searchSubmitBtn: document.getElementById('search-submit-btn'),
    filterStatusContainer: document.getElementById('filter-status-container'),

    // Views
    homeView: document.getElementById('home-view'),
    heroShowcase: document.getElementById('hero-showcase'),
    streamTitle: document.getElementById('stream-title'),
    streamCount: document.getElementById('stream-count'),
    articlesList: document.getElementById('articles-list'),

    // Sidebar
    sidebarIntroText: document.getElementById('sidebar-intro-text'),
    sidebarAboutBtn: document.getElementById('sidebar-about-btn'),
    sidebarCatList: document.getElementById('sidebar-cat-list'),
    sidebarPicksList: document.getElementById('sidebar-picks-list'),
    sidebarTagsCloud: document.getElementById('sidebar-tags-cloud'),

    // Detail View
    articleDetailView: document.getElementById('article-detail-view'),

    // About View
    aboutView: document.getElementById('about-view'),

    // Empty & Error States
    emptyStateView: document.getElementById('empty-state-view'),
    emptyTitle: document.getElementById('empty-title'),
    emptyDesc: document.getElementById('empty-desc'),
    emptyResetBtn: document.getElementById('empty-reset-btn'),

    errorStateView: document.getElementById('error-state-view'),
    errorDesc: document.getElementById('error-desc'),
    errorRetryBtn: document.getElementById('error-retry-btn'),

    // Footer
    footerCategories: document.getElementById('footer-categories'),
    backToTopBtn: document.getElementById('back-to-top-btn')
  };

  // Safe DOM Element Factory Utility
  function el(tag, className, textContent, attributes) {
    const elem = document.createElement(tag);
    if (className) {
      elem.className = className;
    }
    if (textContent !== undefined && textContent !== null) {
      elem.textContent = String(textContent);
    }
    if (attributes && typeof attributes === 'object') {
      for (const [key, value] of Object.entries(attributes)) {
        if (value !== undefined && value !== null) {
          elem.setAttribute(key, String(value));
        }
      }
    }
    return elem;
  }

  // Clear all children safely
  function clearChildren(parent) {
    while (parent.firstChild) {
      parent.removeChild(parent.firstChild);
    }
  }

  // Only intercept primary left click with no modifier keys (Ctrl/Meta/Shift/Alt)
  function isPlainLeftClick(e) {
    return e.button === 0 && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey;
  }

  // Respect user preference for reduced motion
  function scrollToTop() {
    const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth'
    });
  }

  // Content Boundary Validator
  function validateData(json) {
    if (!json || typeof json !== 'object') {
      throw new Error('数据载荷无效：根对象缺失或非对象');
    }

    // Site validation
    if (!json.site || typeof json.site !== 'object') {
      throw new Error('数据格式错误：site 根对象缺失');
    }
    if (typeof json.site.name !== 'string' || !json.site.name.trim()) {
      throw new Error('数据格式错误：site.name 缺失或非有效字符串');
    }
    if (typeof json.site.englishName !== 'string' || !json.site.englishName.trim()) {
      throw new Error('数据格式错误：site.englishName 缺失或非有效字符串');
    }
    if (typeof json.site.tagline !== 'string') {
      throw new Error('数据格式错误：site.tagline 缺失或非字符串');
    }
    if (typeof json.site.description !== 'string') {
      throw new Error('数据格式错误：site.description 缺失或非字符串');
    }
    if (!Array.isArray(json.site.about) || json.site.about.length === 0 || !json.site.about.every(item => typeof item === 'string' && item.trim().length > 0)) {
      throw new Error('数据格式错误：site.about 必须包含至少一个非空字符串段落');
    }

    // Categories validation
    if (!Array.isArray(json.categories) || json.categories.length === 0) {
      throw new Error('数据格式错误：categories 列表缺失或为空');
    }

    const slugFormat = /^[a-z0-9-]+$/;
    const categoryIds = new Set();
    for (const cat of json.categories) {
      if (!cat || typeof cat !== 'object') {
        throw new Error('分类条目无效：非对象');
      }
      if (typeof cat.id !== 'string' || !slugFormat.test(cat.id)) {
        throw new Error(`分类条目 ID [${cat && cat.id}] 不合规：必须为小写字母、数字及连字符组合`);
      }
      if (categoryIds.has(cat.id)) {
        throw new Error(`分类 ID [${cat.id}] 重复定义`);
      }
      categoryIds.add(cat.id);

      if (typeof cat.label !== 'string' || !cat.label.trim()) {
        throw new Error(`分类 [${cat.id}] 缺少有效名称 label`);
      }
    }

    // Articles validation
    if (!Array.isArray(json.articles) || json.articles.length === 0) {
      throw new Error('数据格式错误：articles 列表缺失或为空');
    }

    const dateFormat = /^\d{4}-\d{2}-\d{2}$/;
    const articleSlugs = new Set();

    for (const art of json.articles) {
      if (!art || typeof art !== 'object') {
        throw new Error('文章条目无效：非对象');
      }
      if (typeof art.slug !== 'string' || !slugFormat.test(art.slug)) {
        throw new Error(`文章缺少有效 slug 标识或格式不合规：${art.slug}`);
      }
      if (articleSlugs.has(art.slug)) {
        throw new Error(`文章 slug [${art.slug}] 重复定义`);
      }
      articleSlugs.add(art.slug);

      if (typeof art.title !== 'string' || !art.title.trim()) {
        throw new Error(`文章 [${art.slug}] 缺少有效标题 title`);
      }
      if (typeof art.category !== 'string' || !categoryIds.has(art.category)) {
        throw new Error(`文章 [${art.slug}] 的分类 [${art.category}] 不存在于有效分类列表中`);
      }
      if (typeof art.excerpt !== 'string' || !art.excerpt.trim()) {
        throw new Error(`文章 [${art.slug}] 缺少摘要 excerpt`);
      }
      if (typeof art.publishedAt !== 'string' || !dateFormat.test(art.publishedAt)) {
        throw new Error(`文章 [${art.slug}] 发布日期 publishedAt 格式无效：须为 YYYY-MM-DD`);
      }
      if (!Number.isInteger(art.readMinutes) || art.readMinutes <= 0) {
        throw new Error(`文章 [${art.slug}] 阅读时间 readMinutes 必须为正整数`);
      }
      if (typeof art.featured !== 'boolean') {
        throw new Error(`文章 [${art.slug}] featured 必须为布尔值`);
      }

      // Strict cover path verification: exactly assets/covers/<slug>.svg
      const expectedCover = `assets/covers/${art.slug}.svg`;
      if (art.cover !== expectedCover) {
        throw new Error(`文章 [${art.slug}] 封面路径不合规：期望 "${expectedCover}"，实际 "${art.cover}"`);
      }
      if (typeof art.coverAlt !== 'string' || !art.coverAlt.trim()) {
        throw new Error(`文章 [${art.slug}] 缺少封面描述 coverAlt`);
      }

      // Tags verification
      if (!Array.isArray(art.tags) || !art.tags.every(t => typeof t === 'string' && t.trim().length > 0)) {
        throw new Error(`文章 [${art.slug}] 标签 tags 必须为非空字符串数组`);
      }

      // Takeaways verification
      if (!Array.isArray(art.takeaways) || art.takeaways.length === 0 || !art.takeaways.every(tk => typeof tk === 'string' && tk.trim().length > 0)) {
        throw new Error(`文章 [${art.slug}] 核心结论 takeaways 必须为至少包含一项的非空字符串数组`);
      }

      // Sections verification
      if (!Array.isArray(art.sections) || art.sections.length === 0) {
        throw new Error(`文章 [${art.slug}] 正文 sections 缺失`);
      }
      for (let sIdx = 0; sIdx < art.sections.length; sIdx++) {
        const sec = art.sections[sIdx];
        if (!sec || typeof sec !== 'object') {
          throw new Error(`文章 [${art.slug}] 小节 #${sIdx + 1} 格式无效`);
        }
        if (typeof sec.heading !== 'string' || !sec.heading.trim()) {
          throw new Error(`文章 [${art.slug}] 小节 #${sIdx + 1} 缺少小节标题 heading`);
        }
        if (!Array.isArray(sec.paragraphs) || sec.paragraphs.length === 0 || !sec.paragraphs.every(p => typeof p === 'string' && p.trim().length > 0)) {
          throw new Error(`文章 [${art.slug}] 小节 "${sec.heading}" 的 paragraphs 必须为至少包含一个段落的非空字符串数组`);
        }
      }
    }

    return true;
  }

  // Initialize and Load Data
  async function loadData() {
    try {
      showView('loading');
      const response = await fetch('content/articles.json', {
        headers: { 'Accept': 'application/json' }
      });
      if (!response.ok) {
        throw new Error(`无法载入文章数据 (HTTP ${response.status})：请确认 content/articles.json 文件存在。`);
      }
      const jsonData = await response.json();
      validateData(jsonData);

      state.site = jsonData.site;
      state.categories = jsonData.categories;
      state.articles = jsonData.articles;

      // Populate Lookup Maps
      state.categoryMap.clear();
      for (const cat of jsonData.categories) {
        state.categoryMap.set(cat.id, cat);
      }

      state.articleMap.clear();
      for (const art of jsonData.articles) {
        state.articleMap.set(art.slug, art);
      }

      // Initialize Static Chrome
      setupSiteChrome();

      // Handle Initial Route from URL
      handleRoute();

    } catch (err) {
      console.error('Data Loading Error:', err);
      showErrorState(err.message || '加载文章内容失败，请刷新或稍后再试。');
    }
  }

  // Setup Global Chrome (Masthead, Navigation tabs, Footer)
  function setupSiteChrome() {
    if (state.site.tagline && dom.brandTagline) {
      dom.brandTagline.textContent = state.site.tagline;
    }
    if (state.site.description && dom.sidebarIntroText) {
      dom.sidebarIntroText.textContent = state.site.description;
    }

    // Build Nav Categories (clean navigation buttons, no tablist/tab semantics)
    clearChildren(dom.navCategories);
    const allBtn = el('button', 'nav-item is-active', '全部 ALL', {
      'type': 'button',
      'data-cat': 'all',
      'aria-current': 'page'
    });
    dom.navCategories.appendChild(allBtn);

    for (const cat of state.categories) {
      const btn = el('button', 'nav-item', `${cat.label} ${cat.id.toUpperCase()}`, {
        'type': 'button',
        'data-cat': cat.id
      });
      dom.navCategories.appendChild(btn);
    }

    // Build Footer Categories
    clearChildren(dom.footerCategories);
    for (const cat of state.categories) {
      const footerLink = el('button', 'footer-link', cat.label, {
        'type': 'button',
        'data-cat': cat.id
      });
      footerLink.addEventListener('click', () => {
        navigateTo({ category: cat.id });
        scrollToTop();
      });
      dom.footerCategories.appendChild(footerLink);
    }

    // Setup Sidebar Widgets
    setupSidebarWidgets();
  }

  // Setup Sidebar Widgets
  function setupSidebarWidgets() {
    // 1. Category Index Widget
    clearChildren(dom.sidebarCatList);
    const countMap = new Map();
    for (const art of state.articles) {
      countMap.set(art.category, (countMap.get(art.category) || 0) + 1);
    }

    for (const cat of state.categories) {
      const count = countMap.get(cat.id) || 0;
      const li = el('li', 'sidebar-cat-item');
      const catBtn = el('button', 'sidebar-cat-link', null, {
        'type': 'button',
        'data-cat': cat.id
      });
      const nameSpan = el('span', 'sidebar-cat-name', cat.label);
      const countSpan = el('span', 'sidebar-cat-count', `[ ${count} ]`);
      catBtn.appendChild(nameSpan);
      catBtn.appendChild(countSpan);

      catBtn.addEventListener('click', () => {
        navigateTo({ category: cat.id });
        scrollToTop();
      });

      li.appendChild(catBtn);
      dom.sidebarCatList.appendChild(li);
    }

    // 2. Curated Picks Widget (featured articles)
    clearChildren(dom.sidebarPicksList);
    const featuredArticles = state.articles.filter(a => a.featured);
    for (const art of featuredArticles) {
      const pickItem = el('div', 'pick-item');

      const thumbWrap = el('div', 'pick-thumb-wrapper');
      const thumb = el('img', 'pick-thumb', null, {
        'src': art.cover,
        'alt': art.coverAlt,
        'loading': 'lazy'
      });
      thumbWrap.appendChild(thumb);

      const content = el('div', 'pick-content');
      const catObj = state.categoryMap.get(art.category);
      const catLabel = el('div', 'pick-category', catObj ? catObj.label : art.category);

      const titleDiv = el('h4', 'pick-title');
      const titleLink = el('a', null, art.title, {
        'href': `?article=${encodeURIComponent(art.slug)}`
      });
      titleLink.addEventListener('click', (e) => {
        if (!isPlainLeftClick(e)) return;
        e.preventDefault();
        navigateTo({ article: art.slug });
        scrollToTop();
      });
      titleDiv.appendChild(titleLink);

      content.appendChild(catLabel);
      content.appendChild(titleDiv);

      pickItem.appendChild(thumbWrap);
      pickItem.appendChild(content);

      dom.sidebarPicksList.appendChild(pickItem);
    }

    // 3. Tags Cloud
    clearChildren(dom.sidebarTagsCloud);
    const tagSet = new Set();
    for (const art of state.articles) {
      for (const t of art.tags) {
        tagSet.add(t);
      }
    }

    for (const tag of tagSet) {
      const tagBtn = el('button', 'tag-badge', `# ${tag}`, {
        'type': 'button'
      });
      tagBtn.addEventListener('click', () => {
        dom.searchInput.value = tag;
        dom.searchClearBtn.hidden = false;
        navigateTo({ category: state.activeCategory, q: tag });
        scrollToTop();
      });
      dom.sidebarTagsCloud.appendChild(tagBtn);
    }
  }

  // Routing and Navigation Handler
  function handleRoute() {
    const params = new URLSearchParams(window.location.search);
    const hasArticle = params.has('article');
    const hasPage = params.has('page');
    const hasCategory = params.has('category');
    const hasQuery = params.has('q');

    const articleSlug = params.get('article');
    const pageParam = params.get('page');
    const categoryParam = params.get('category');
    const queryParam = params.get('q');

    // 1. Article detail view
    if (hasArticle) {
      if (!articleSlug || !state.articleMap.has(articleSlug)) {
        showNotFoundState(articleSlug ? `未找到标识为 "${articleSlug}" 的文章。` : '未指定有效文章标识。');
        return;
      }
      renderArticleDetail(articleSlug);
      return;
    }

    // 2. Static pages (only 'about' is valid)
    if (hasPage) {
      if (pageParam === 'about') {
        renderAboutView();
        return;
      }
      showNotFoundState(`未找到请求的页面 "${pageParam}"。`);
      return;
    }

    // 3. Category validation: unknown category must show not found, not disguise as home
    if (hasCategory && categoryParam !== 'all' && !state.categoryMap.has(categoryParam)) {
      showNotFoundState(`未找到分类 "${categoryParam}"。`);
      return;
    }

    // 4. Valid list / home view
    state.activeCategory = (hasCategory && state.categoryMap.has(categoryParam)) ? categoryParam : 'all';
    state.searchQuery = (queryParam || '').trim();

    // Preserve current list parameters for "返回文章列表"
    state.lastListQuery = {
      category: state.activeCategory,
      q: state.searchQuery
    };

    // Sync search input
    dom.searchInput.value = state.searchQuery;
    dom.searchClearBtn.hidden = !state.searchQuery;

    renderHomeView();
  }

  function navigateTo(queryObj, replace = false) {
    const params = new URLSearchParams();
    if (queryObj.article) {
      params.set('article', queryObj.article);
    } else if (queryObj.page) {
      params.set('page', queryObj.page);
    } else {
      if (queryObj.category && queryObj.category !== 'all') {
        params.set('category', queryObj.category);
      }
      if (queryObj.q && queryObj.q.trim()) {
        params.set('q', queryObj.q.trim());
      }
    }

    const queryStr = params.toString();
    const newUrl = queryStr ? `?${queryStr}` : window.location.pathname;

    if (replace) {
      history.replaceState(null, '', newUrl);
    } else {
      history.pushState(null, '', newUrl);
    }

    handleRoute();
  }

  // View Switching Controller
  function showView(viewName) {
    state.currentPage = viewName;
    dom.homeView.hidden = (viewName !== 'home');
    dom.articleDetailView.hidden = (viewName !== 'article');
    dom.aboutView.hidden = (viewName !== 'about');
    dom.emptyStateView.hidden = (viewName !== 'empty');
    dom.errorStateView.hidden = (viewName !== 'error');

    // Hide filter status bar whenever we are outside home view
    if (viewName !== 'home') {
      dom.filterStatusContainer.hidden = true;
    }

    // Update Nav item active states
    const navButtons = dom.navCategories.querySelectorAll('.nav-item');
    for (const btn of navButtons) {
      const cat = btn.getAttribute('data-cat');
      const isActive = (viewName === 'home' && cat === state.activeCategory);
      btn.classList.toggle('is-active', isActive);
      if (isActive) {
        btn.setAttribute('aria-current', 'page');
      } else {
        btn.removeAttribute('aria-current');
      }
    }

    // Nav About button active state
    if (dom.navAboutBtn) {
      const isAbout = (viewName === 'about');
      dom.navAboutBtn.classList.toggle('is-active', isAbout);
      if (isAbout) {
        dom.navAboutBtn.setAttribute('aria-current', 'page');
      } else {
        dom.navAboutBtn.removeAttribute('aria-current');
      }
    }

    // Move keyboard focus away from hidden DOM
    if (dom.mainContent) {
      dom.mainContent.focus({ preventScroll: true });
    }
  }

  // Render Home / Magazine Stream View
  function renderHomeView() {
    const { activeCategory, searchQuery } = state;

    // Filter articles
    let filtered = state.articles.slice();

    if (activeCategory !== 'all') {
      filtered = filtered.filter(a => a.category === activeCategory);
    }

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(a => {
        const titleMatch = a.title.toLowerCase().includes(q);
        const excerptMatch = a.excerpt.toLowerCase().includes(q);
        const tagMatch = a.tags.some(t => t.toLowerCase().includes(q));
        const takeawayMatch = a.takeaways.some(tk => tk.toLowerCase().includes(q));
        const sectionMatch = a.sections.some(s =>
          s.heading.toLowerCase().includes(q) ||
          s.paragraphs.some(p => p.toLowerCase().includes(q))
        );
        return titleMatch || excerptMatch || tagMatch || takeawayMatch || sectionMatch;
      });
    }

    // Check Empty State
    if (filtered.length === 0) {
      showEmptyState();
      return;
    }

    showView('home');

    // Render Filter Status Bar if active filter/search
    renderFilterStatusBar();

    // Render Hero Showcase
    if (activeCategory === 'all' && !searchQuery) {
      dom.heroShowcase.hidden = false;
      const heroArticle = state.articles.find(a => a.featured) || state.articles[0];
      renderHeroCard(heroArticle);

      dom.streamTitle.textContent = '最新文章 / LATEST ARTICLES';
      renderArticlesList(filtered);
    } else {
      dom.heroShowcase.hidden = true;
      clearChildren(dom.heroShowcase);

      let titleText = '文章列表 / ARTICLES';
      if (activeCategory !== 'all') {
        const catObj = state.categoryMap.get(activeCategory);
        titleText = `${catObj ? catObj.label : activeCategory} / ARTICLES`;
      }
      if (searchQuery) {
        titleText = `搜索结果 / SEARCH: "${searchQuery}"`;
      }
      dom.streamTitle.textContent = titleText;
      renderArticlesList(filtered);
    }

    dom.streamCount.textContent = `共 ${filtered.length} 篇`;
  }

  // Render Filter Status Bar
  function renderFilterStatusBar() {
    const { activeCategory, searchQuery } = state;
    clearChildren(dom.filterStatusContainer);

    if (activeCategory === 'all' && !searchQuery) {
      dom.filterStatusContainer.hidden = true;
      return;
    }

    dom.filterStatusContainer.hidden = false;

    const badgeDiv = el('div', 'filter-badge');
    const badgeLabel = el('span', null, '当前筛选：');
    badgeDiv.appendChild(badgeLabel);

    if (activeCategory !== 'all') {
      const catObj = state.categoryMap.get(activeCategory);
      const catChip = el('strong', null, catObj ? `[栏目: ${catObj.label}]` : `[栏目: ${activeCategory}]`);
      badgeDiv.appendChild(catChip);
    }

    if (searchQuery) {
      const qChip = el('strong', null, ` [搜索词: "${searchQuery}"]`);
      badgeDiv.appendChild(qChip);
    }

    const resetBtn = el('button', 'filter-reset-btn', '清除全部筛选 ×', {
      'type': 'button'
    });
    resetBtn.addEventListener('click', () => {
      dom.searchInput.value = '';
      dom.searchClearBtn.hidden = true;
      navigateTo({ category: 'all', q: '' });
      scrollToTop();
    });

    dom.filterStatusContainer.appendChild(badgeDiv);
    dom.filterStatusContainer.appendChild(resetBtn);
  }

  // Render Hero Showcase Card
  function renderHeroCard(article) {
    clearChildren(dom.heroShowcase);
    const card = el('div', 'hero-card');

    // Left Large Cover
    const coverWrapper = el('div', 'hero-cover-wrapper');
    const img = el('img', 'hero-cover-img', null, {
      'src': article.cover,
      'alt': article.coverAlt,
      'loading': 'eager'
    });
    coverWrapper.appendChild(img);

    // Right Content
    const content = el('div', 'hero-content');

    const meta = el('div', 'hero-meta');
    const catObj = state.categoryMap.get(article.category);
    const catTag = el('span', 'category-tag', catObj ? catObj.label : article.category);
    const readTime = el('span', null, `${article.readMinutes} 分钟阅读`);
    const pubDate = el('span', null, article.publishedAt);
    meta.appendChild(catTag);
    meta.appendChild(readTime);
    meta.appendChild(pubDate);

    const titleH2 = el('h2', 'hero-title');
    const titleLink = el('a', null, article.title, {
      'href': `?article=${encodeURIComponent(article.slug)}`
    });
    titleLink.addEventListener('click', (e) => {
      if (!isPlainLeftClick(e)) return;
      e.preventDefault();
      navigateTo({ article: article.slug });
      scrollToTop();
    });
    titleH2.appendChild(titleLink);

    const excerptP = el('p', 'hero-excerpt', article.excerpt);

    const footer = el('div', 'hero-footer');
    const readLink = el('a', 'read-more-link', '阅读全文 →', {
      'href': `?article=${encodeURIComponent(article.slug)}`
    });
    readLink.addEventListener('click', (e) => {
      if (!isPlainLeftClick(e)) return;
      e.preventDefault();
      navigateTo({ article: article.slug });
      scrollToTop();
    });
    footer.appendChild(readLink);

    content.appendChild(meta);
    content.appendChild(titleH2);
    content.appendChild(excerptP);
    content.appendChild(footer);

    card.appendChild(coverWrapper);
    card.appendChild(content);

    dom.heroShowcase.appendChild(card);
  }

  // Render Articles Feed List
  function renderArticlesList(articles) {
    clearChildren(dom.articlesList);

    for (const art of articles) {
      const card = el('article', 'article-card');

      // Cover Frame
      const coverWrapper = el('div', 'card-cover-wrapper');
      const img = el('img', 'card-cover-img', null, {
        'src': art.cover,
        'alt': art.coverAlt,
        'loading': 'lazy'
      });
      coverWrapper.appendChild(img);

      // Meta row
      const meta = el('div', 'card-meta');
      const catObj = state.categoryMap.get(art.category);
      const catBadge = el('span', 'category-tag', catObj ? catObj.label : art.category);
      const readSpan = el('span', null, `${art.readMinutes} 分钟阅读`);
      const dateSpan = el('span', null, art.publishedAt);
      meta.appendChild(catBadge);
      meta.appendChild(readSpan);
      meta.appendChild(dateSpan);

      // Title
      const titleH3 = el('h3', 'card-title');
      const titleLink = el('a', null, art.title, {
        'href': `?article=${encodeURIComponent(art.slug)}`
      });
      titleLink.addEventListener('click', (e) => {
        if (!isPlainLeftClick(e)) return;
        e.preventDefault();
        navigateTo({ article: art.slug });
        scrollToTop();
      });
      titleH3.appendChild(titleLink);

      // Excerpt
      const excerptP = el('p', 'card-excerpt', art.excerpt);

      // Footer: Tags + Read Link
      const footer = el('div', 'card-footer');
      const tagsContainer = el('div', 'card-tags');
      for (const t of art.tags) {
        const tagSpan = el('button', 'tag-badge', `# ${t}`, { 'type': 'button' });
        tagSpan.addEventListener('click', () => {
          dom.searchInput.value = t;
          dom.searchClearBtn.hidden = false;
          navigateTo({ category: state.activeCategory, q: t });
          scrollToTop();
        });
        tagsContainer.appendChild(tagSpan);
      }

      const readMore = el('a', 'read-more-link', '阅读全文 →', {
        'href': `?article=${encodeURIComponent(art.slug)}`
      });
      readMore.addEventListener('click', (e) => {
        if (!isPlainLeftClick(e)) return;
        e.preventDefault();
        navigateTo({ article: art.slug });
        scrollToTop();
      });

      footer.appendChild(tagsContainer);
      footer.appendChild(readMore);

      card.appendChild(coverWrapper);
      card.appendChild(meta);
      card.appendChild(titleH3);
      card.appendChild(excerptP);
      card.appendChild(footer);

      dom.articlesList.appendChild(card);
    }
  }

  // Render Full Article Detail View
  function renderArticleDetail(slug) {
    const article = state.articleMap.get(slug);
    if (!article) {
      showNotFoundState(`未找到标识为 "${slug}" 的文章。`);
      return;
    }

    state.activeArticleSlug = slug;
    clearChildren(dom.articleDetailView);
    showView('article');

    // 1. Back Navigation Button
    const backNav = el('nav', 'article-back-nav', null, { 'aria-label': '返回导航' });
    const backBtn = el('button', 'btn-back', '← 返回文章列表', { 'type': 'button' });
    backBtn.addEventListener('click', () => {
      const target = state.lastListQuery || { category: 'all', q: '' };
      navigateTo(target);
      scrollToTop();
    });
    backNav.appendChild(backBtn);
    dom.articleDetailView.appendChild(backNav);

    // 2. Article Header
    const header = el('header', 'article-header');

    const metaBar = el('div', 'article-meta-bar');
    const catObj = state.categoryMap.get(article.category);
    const catTag = el('span', 'category-tag', catObj ? catObj.label : article.category);
    const readSpan = el('span', null, `约 ${article.readMinutes} 分钟阅读`);
    const dateSpan = el('span', null, `发布日期：${article.publishedAt}`);
    metaBar.appendChild(catTag);
    metaBar.appendChild(readSpan);
    metaBar.appendChild(dateSpan);

    const headline = el('h1', 'article-headline', article.title);
    const lead = el('div', 'article-lead', article.excerpt);

    const tagsRow = el('div', 'article-tags-row');
    for (const t of article.tags) {
      const tagBadge = el('button', 'tag-badge', `# ${t}`, { 'type': 'button' });
      tagBadge.addEventListener('click', () => {
        dom.searchInput.value = t;
        dom.searchClearBtn.hidden = false;
        navigateTo({ category: state.activeCategory, q: t });
        scrollToTop();
      });
      tagsRow.appendChild(tagBadge);
    }

    header.appendChild(metaBar);
    header.appendChild(headline);
    header.appendChild(lead);
    header.appendChild(tagsRow);
    dom.articleDetailView.appendChild(header);

    // 3. Main Full Cover Image
    const coverFrame = el('div', 'article-cover-frame');
    const mainImg = el('img', 'article-cover-img', null, {
      'src': article.cover,
      'alt': article.coverAlt,
      'loading': 'eager'
    });
    coverFrame.appendChild(mainImg);
    dom.articleDetailView.appendChild(coverFrame);

    // 4. Article Body (Sections)
    const body = el('div', 'article-body');
    for (const sec of article.sections) {
      const secElem = el('section', 'article-section');
      const h2 = el('h2', 'section-heading', sec.heading);
      secElem.appendChild(h2);

      for (const para of sec.paragraphs) {
        const p = el('p', 'article-paragraph', para);
        secElem.appendChild(p);
      }
      body.appendChild(secElem);
    }

    // 5. Takeaways Box (核心结论)
    const takeawaysBox = el('aside', 'takeaways-box', null, { 'aria-label': '核心结论' });
    const tkHeading = el('h3', 'takeaways-heading', '核心结论 // KEY TAKEAWAYS');
    const tkList = el('ul', 'takeaways-list');
    for (const tk of article.takeaways) {
      const li = el('li', 'takeaways-item', tk);
      tkList.appendChild(li);
    }
    takeawaysBox.appendChild(tkHeading);
    takeawaysBox.appendChild(tkList);
    body.appendChild(takeawaysBox);

    dom.articleDetailView.appendChild(body);

    // 6. Action Bar (Copy link, back to top)
    const actionsBar = el('div', 'article-actions-bar');

    const copyBtn = el('button', 'btn-action', '复制本文链接', { 'type': 'button' });
    const copyMsg = el('span', 'copy-feedback-msg', '', { 'aria-live': 'polite' });
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(window.location.href);
        copyMsg.textContent = '✓ 链接已复制到剪贴板';
        setTimeout(() => {
          copyMsg.textContent = '';
        }, 3000);
      } catch {
        copyMsg.textContent = '复制失败，请直接复制地址栏链接。';
      }
    });

    const backTopBtn = el('button', 'btn-action', '返回文章顶部 ↑', { 'type': 'button' });
    backTopBtn.addEventListener('click', () => {
      scrollToTop();
    });

    const leftGroup = el('div', 'article-actions-left');
    leftGroup.appendChild(copyBtn);
    leftGroup.appendChild(copyMsg);

    actionsBar.appendChild(leftGroup);
    actionsBar.appendChild(backTopBtn);
    dom.articleDetailView.appendChild(actionsBar);

    // 7. Related Articles Section
    renderRelatedArticles(article);
  }

  // Render Related Articles
  function renderRelatedArticles(currentArticle) {
    const relatedSection = el('section', 'related-section', null, { 'aria-label': '相关文章推荐' });
    const heading = el('h3', 'related-title', '相关阅读 // RELATED ARTICLES');
    relatedSection.appendChild(heading);

    // Find related: same category or sharing tags, excluding current
    const candidates = state.articles.filter(a => a.slug !== currentArticle.slug);
    candidates.sort((a, b) => {
      let scoreA = (a.category === currentArticle.category ? 2 : 0);
      let scoreB = (b.category === currentArticle.category ? 2 : 0);
      for (const t of a.tags) {
        if (currentArticle.tags.includes(t)) scoreA += 1;
      }
      for (const t of b.tags) {
        if (currentArticle.tags.includes(t)) scoreB += 1;
      }
      return scoreB - scoreA;
    });

    const topRelated = candidates.slice(0, 3);
    const grid = el('div', 'related-grid');

    for (const rel of topRelated) {
      const card = el('div', 'related-card');

      const thumbWrapper = el('div', 'related-thumb-wrapper');
      const thumb = el('img', 'related-thumb', null, {
        'src': rel.cover,
        'alt': rel.coverAlt,
        'loading': 'lazy'
      });
      thumbWrapper.appendChild(thumb);

      const titleH4 = el('h4', 'related-card-title');
      const titleLink = el('a', null, rel.title, {
        'href': `?article=${encodeURIComponent(rel.slug)}`
      });
      titleLink.addEventListener('click', (e) => {
        if (!isPlainLeftClick(e)) return;
        e.preventDefault();
        navigateTo({ article: rel.slug });
        scrollToTop();
      });
      titleH4.appendChild(titleLink);

      const excerptP = el('p', 'related-card-excerpt', rel.excerpt);

      card.appendChild(thumbWrapper);
      card.appendChild(titleH4);
      card.appendChild(excerptP);

      grid.appendChild(card);
    }

    relatedSection.appendChild(grid);
    dom.articleDetailView.appendChild(relatedSection);
  }

  // Render About View
  function renderAboutView() {
    clearChildren(dom.aboutView);
    showView('about');

    const header = el('header', 'about-header');
    const titleH1 = el('h1', 'about-title', state.site.name);
    const subtitle = el('div', 'about-subtitle', state.site.englishName);
    header.appendChild(titleH1);
    header.appendChild(subtitle);
    dom.aboutView.appendChild(header);

    // Lead
    if (state.site.description) {
      const lead = el('div', 'about-intro-lead', state.site.description);
      dom.aboutView.appendChild(lead);
    }

    // Editorial paragraphs
    const paragraphsDiv = el('div', 'about-paragraphs');
    for (const text of state.site.about) {
      const p = el('p', null, text);
      paragraphsDiv.appendChild(p);
    }
    dom.aboutView.appendChild(paragraphsDiv);

    // Editorial Principles Box
    const principlesBox = el('div', 'about-principles');
    const prinTitle = el('h3', 'principles-title', '编辑准则与边界');
    principlesBox.appendChild(prinTitle);

    const prinGrid = el('div', 'principles-grid');

    const p1 = el('div', 'principle-box');
    p1.appendChild(el('div', 'principle-name', '01 机制先于速度'));
    p1.appendChild(el('div', 'principle-desc', '不追求发布当天的新闻通稿，专注探讨模型的能力机制、推理余量与工程取舍。'));

    const p2 = el('div', 'principle-box');
    p2.appendChild(el('div', 'principle-name', '02 边界写得具体'));
    p2.appendChild(el('div', 'principle-desc', '拒绝「效果因人而异」的空话，把失真情景、检索噪声和上下文瓶颈标到具体位置。'));

    const p3 = el('div', 'principle-box');
    p3.appendChild(el('div', 'principle-name', '03 证据可被追溯'));
    p3.appendChild(el('div', 'principle-desc', '明确区分模型回答中的原文引用与外推推测，把「无证据」当成一种正常且重要的输出。'));

    const p4 = el('div', 'principle-box');
    p4.appendChild(el('div', 'principle-name', '04 决断保留给人'));
    p4.appendChild(el('div', 'principle-desc', '工具负责穷举、切分与表达建议，论点取舍、审美定调与最终责任交由人把守。'));

    prinGrid.appendChild(p1);
    prinGrid.appendChild(p2);
    prinGrid.appendChild(p3);
    prinGrid.appendChild(p4);

    principlesBox.appendChild(prinGrid);
    dom.aboutView.appendChild(principlesBox);

    // Return Button
    const returnNav = el('div', null);
    const returnBtn = el('button', 'btn btn-secondary', '← 返回阅读文章', { 'type': 'button' });
    returnBtn.addEventListener('click', () => {
      const target = state.lastListQuery || { category: 'all', q: '' };
      navigateTo(target);
      scrollToTop();
    });
    returnNav.appendChild(returnBtn);
    dom.aboutView.appendChild(returnNav);
  }

  // Show Empty State (No search results / filter results)
  function showEmptyState() {
    showView('empty');
    dom.filterStatusContainer.hidden = true;
    dom.emptyTitle.textContent = '未找到相关文章';
    if (state.searchQuery && state.activeCategory !== 'all') {
      const catObj = state.categoryMap.get(state.activeCategory);
      const catLabel = catObj ? catObj.label : state.activeCategory;
      dom.emptyDesc.textContent = `在「${catLabel}」栏目下未检索到与 "${state.searchQuery}" 相关的文章，建议尝试其他关键词或查看全部文章。`;
    } else if (state.searchQuery) {
      dom.emptyDesc.textContent = `未检索到与 "${state.searchQuery}" 相关的文章，建议尝试其他关键词或查看全部文章。`;
    } else {
      dom.emptyDesc.textContent = '当前分类下暂无文章，建议查看全部文章。';
    }
  }

  // Show 404 / Not Found State
  function showNotFoundState(message) {
    showView('empty');
    dom.filterStatusContainer.hidden = true;
    dom.emptyTitle.textContent = '页面或内容未找到';
    dom.emptyDesc.textContent = message || '您访问的页面或文章不存在，建议返回全部文章列表。';
  }

  // Show Error State
  function showErrorState(message) {
    showView('error');
    dom.filterStatusContainer.hidden = true;
    dom.errorDesc.textContent = message;
  }

  // Register Global Event Listeners
  function setupEventListeners() {
    // Brand link -> Return to Home
    dom.brandLink.addEventListener('click', (e) => {
      if (!isPlainLeftClick(e)) return;
      e.preventDefault();
      dom.searchInput.value = '';
      dom.searchClearBtn.hidden = true;
      navigateTo({ category: 'all', q: '' });
      scrollToTop();
    });

    // Navigation Category Tabs (Event Delegation)
    dom.navCategories.addEventListener('click', (e) => {
      const btn = e.target.closest('.nav-item');
      if (!btn) return;
      const cat = btn.getAttribute('data-cat');
      if (cat) {
        navigateTo({ category: cat });
        scrollToTop();
      }
    });

    // About Navigation Button
    dom.navAboutBtn.addEventListener('click', () => {
      navigateTo({ page: 'about' });
      scrollToTop();
    });

    // Sidebar About Button
    dom.sidebarAboutBtn.addEventListener('click', () => {
      navigateTo({ page: 'about' });
      scrollToTop();
    });

    // Search Input Form (combines current category with search query)
    dom.searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = dom.searchInput.value.trim();
      navigateTo({ category: state.activeCategory, q: val });
      scrollToTop();
    });

    dom.searchInput.addEventListener('input', (e) => {
      const val = e.target.value.trim();
      dom.searchClearBtn.hidden = !val;
    });

    // Search Clear Button
    dom.searchClearBtn.addEventListener('click', () => {
      dom.searchInput.value = '';
      dom.searchClearBtn.hidden = true;
      navigateTo({ category: state.activeCategory, q: '' });
      scrollToTop();
    });

    // Empty Reset Button
    dom.emptyResetBtn.addEventListener('click', () => {
      dom.searchInput.value = '';
      dom.searchClearBtn.hidden = true;
      navigateTo({ category: 'all', q: '' });
      scrollToTop();
    });

    // Error Retry Button
    dom.errorRetryBtn.addEventListener('click', () => {
      loadData();
    });

    // Back to Top Button
    dom.backToTopBtn.addEventListener('click', () => {
      scrollToTop();
    });

    // Browser PopState (Back / Forward)
    window.addEventListener('popstate', () => {
      handleRoute();
    });
  }

  // Start Application
  setupEventListeners();
  loadData();

})();
