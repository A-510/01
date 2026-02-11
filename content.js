// 全局变量
let selectedElement = null; // 用户手动选中的元素
let isSelectorMode = false; // 是否处于选取模式

// 1. 初始化
function init() {
  // 包裹在容器中以隔离样式
  const root = document.createElement('div');
  root.id = 'bne-root-container';
  document.body.appendChild(root);

  // SVG 图标字符串 (解决图标裂开问题)
  const iconSvg = `<svg viewBox="0 0 24 24"><path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"/></svg>`;

  // 注入HTML
  root.innerHTML = `
    <div id="bne-float-btn" title="导出笔记">${iconSvg}</div>
    <div id="bne-panel">
      <div class="bne-header">
        <span class="bne-title">笔记导出助手</span>
        <span id="bne-close">✕</span>
      </div>
      
      <label class="bne-label">1. 笔记标题</label>
      <input type="text" id="bne-title" class="bne-input" placeholder="输入文件名...">
      
      <label class="bne-label">2. 找不到内容？试试手动选取</label>
      <button id="bne-select-btn" class="bne-btn bne-btn-select">
        🎯 点击此处，然后点选笔记文字
      </button>
      
      <div style="margin-top: 15px;"></div>
      <button id="bne-export-btn" class="bne-btn bne-btn-export">
        📥 导出 Markdown
      </button>
      <div id="bne-msg" style="font-size:12px; color:#fb7299; margin-top:5px;"></div>
    </div>
  `;

  bindEvents();
}

// 2. 绑定事件
function bindEvents() {
  const floatBtn = document.getElementById('bne-float-btn');
  const panel = document.getElementById('bne-panel');
  const closeBtn = document.getElementById('bne-close');
  const exportBtn = document.getElementById('bne-export-btn');
  const selectBtn = document.getElementById('bne-select-btn');

  // 悬浮球开关
  floatBtn.addEventListener('click', () => {
    const isHidden = panel.style.display === 'none' || panel.style.display === '';
    panel.style.display = isHidden ? 'block' : 'none';
    if(isHidden) {
      // 自动尝试获取标题
      const autoTitle = document.querySelector('.video-title')?.innerText 
                     || document.title.replace('_哔哩哔哩_bilibili', '');
      document.getElementById('bne-title').value = autoTitle.trim();
    }
  });

  // 关闭面板
  closeBtn.addEventListener('click', () => panel.style.display = 'none');

  // 开启/关闭 手动选取模式
  selectBtn.addEventListener('click', () => {
    isSelectorMode = !isSelectorMode;
    if (isSelectorMode) {
      selectBtn.innerText = "正在选取... (请点击右侧笔记正文)";
      selectBtn.style.background = "#fb7299";
      selectBtn.style.color = "white";
      enableSelector();
    } else {
      disableSelector();
    }
  });

  // 导出按钮
  exportBtn.addEventListener('click', () => {
    let contentHtml = '';

    // 优先使用手动选取的元素
    if (selectedElement) {
      contentHtml = selectedElement.innerHTML;
    } else {
      // 否则尝试自动抓取 (针对你的截图场景进行了增强)
      const strategies = [
        '.note-detail-content', // 个人空间常见类名
        '.note-content', 
        '.ql-editor',           // 编辑器模式
        '.article-content',
        'div[class*="content"]' // 模糊匹配
      ];

      for (let selector of strategies) {
        // 尝试找到字数最多的那个元素
        const els = document.querySelectorAll(selector);
        for(let el of els) {
           if(el.innerText.length > 50 && el.innerText.length > contentHtml.length) {
               contentHtml = el.innerHTML;
           }
        }
      }
    }

    if (!contentHtml || contentHtml.length < 10) {
      document.getElementById('bne-msg').innerText = "⚠️ 未获取到内容，请使用上方'手动选取'按钮！";
      return;
    }

    const title = document.getElementById('bne-title').value || 'bili_note';
    const md = htmlToMarkdown(contentHtml);
    download(md, title + '.md');
    document.getElementById('bne-msg').innerText = "✅ 导出成功";
  });
}

// 3. 手动选取逻辑 (核心修复)
function enableSelector() {
  document.addEventListener('mouseover', handleMouseOver);
  document.addEventListener('click', handleClick, true); // true = 捕获阶段
}

function disableSelector() {
  document.removeEventListener('mouseover', handleMouseOver);
  document.removeEventListener('click', handleClick, true);
  
  // 恢复按钮样式
  const btn = document.getElementById('bne-select-btn');
  btn.innerText = "🎯 重新选取区域";
  btn.style.background = "#f1f2f3";
  btn.style.color = "#333";
  isSelectorMode = false;
  
  // 移除高亮
  const old = document.querySelector('.bne-highlight-hover');
  if(old) old.classList.remove('bne-highlight-hover');
}

function handleMouseOver(e) {
  if (e.target.id && e.target.id.startsWith('bne-')) return; // 忽略插件自己的UI
  
  // 移除旧的高亮
  const old = document.querySelector('.bne-highlight-hover');
  if (old) old.classList.remove('bne-highlight-hover');
  
  // 添加新的高亮
  e.target.classList.add('bne-highlight-hover');
}

function handleClick(e) {
  if (e.target.id && e.target.id.startsWith('bne-')) return;
  
  e.preventDefault();
  e.stopPropagation();
  
  // 锁定当前元素
  selectedElement = e.target;
  selectedElement.classList.remove('bne-highlight-hover');
  selectedElement.classList.add('bne-selected-target');
  
  // 闪烁提示
  selectedElement.style.transition = "background 0.5s";
  selectedElement.style.backgroundColor = "yellow";
  setTimeout(() => selectedElement.style.backgroundColor = "", 500);

  // 关闭选取模式
  disableSelector();
  document.getElementById('bne-msg').innerText = "已锁定区域，请点击导出";
}

// 4. 下载逻辑
function download(content, filename) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
}

// 5. 转换逻辑 (HTML -> Markdown)
function htmlToMarkdown(html) {
  let md = html;
  md = md.replace(/<br>/gi, '\n');
  md = md.replace(/<div>/gi, '\n');
  md = md.replace(/<\/div>/gi, '');
  md = md.replace(/<p>/gi, '\n');
  md = md.replace(/<\/p>/gi, '\n');
  md = md.replace(/<h[1-6][^>]*>(.*?)<\/h[1-6]>/gi, '\n## $1\n');
  md = md.replace(/<strong[^>]*>(.*?)<\/strong>/gi, '$1');
  md = md.replace(/<img[^>]*src="([^"]*)"[^>]*>/gi, '\n![]($1)\n');
  md = md.replace(/<li[^>]*>(.*?)<\/li>/gi, '- $1\n');
  md = md.replace(/<[^>]*>/g, ''); // 清理所有剩余标签
  md = md.replace(/&nbsp;/g, ' ');
  return md;
}

// 启动
setTimeout(init, 1000);