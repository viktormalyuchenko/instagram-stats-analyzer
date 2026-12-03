/* Editorial pages have no archive access. Events contain only public page identifiers. */
document.addEventListener('DOMContentLoaded',()=>{
 const goal=(name,params={})=>{if(location.hostname==='inst.viktoor.ru'&&typeof window.ym==='function')window.ym(114860301,'reachGoal',name,{ui_version:'instagram-2026',...params});};
 const article=document.querySelector('[data-article]');
 if(article)goal('read_article',{article:article.dataset.article});
 if(document.querySelector('[data-full-guide]'))goal('view_full_guide');
 document.querySelectorAll('[data-start-analysis]').forEach(link=>link.addEventListener('click',()=>goal('article_start',{source:article?article.dataset.article:'guide'})));
});
