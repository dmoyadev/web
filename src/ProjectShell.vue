<script setup lang="ts">
import { onBeforeMount, onBeforeUnmount, onMounted, provide, ref } from 'vue';
import ProjectPage from './components/project/ProjectPage.vue';
import { pages } from './data/pages';
import { LANG, type Lang } from './i18n';
import { ownsTheBar, projectAt, projectUrl } from './lib/routes';
import { initCalm } from './motion/calm';

/** The page of a project when it is on its own, at its own address. */
const props = defineProps<{ id: string; lang: Lang }>();
const lang = ref<Lang>(props.lang);
provide(LANG, lang);

function change(to: Lang) {
	lang.value = to;
	document.documentElement.lang = to;
	document.title = `${pages[props.id]!.title[to]} · Dani Moya`;
	document.querySelector('meta[name="description"]')?.setAttribute('content', pages[props.id]!.lead[to]);
	try {
		localStorage.setItem('dmoyadev:lang', to);
	} catch {
		/* private mode */
	}
	if (ownsTheBar()) {
		history.replaceState(history.state, '', projectUrl(to, props.id));
	}
}

/** Somebody can get here by reloading on top of the front page, whose steps are still in the history. */
const travel = () => projectAt(location.pathname) !== props.id && location.reload();
/** Whoever goes to the next one sees its strip become the new page, where browsers know how to do it. */
function leave(e: MouseEvent) {
	const strip = (e.target as Element).closest<HTMLElement>('.page__next');
	if (strip) {
		document.querySelector<HTMLElement>('.page__hero')!.style.viewTransitionName = 'none';
		strip.style.viewTransitionName = 'project';
	}
}
onBeforeMount(initCalm);
onMounted(() => {
	addEventListener('popstate', travel);
	addEventListener('click', leave);
});
onBeforeUnmount(() => {
	removeEventListener('popstate', travel);
	removeEventListener('click', leave);
});
</script>

<template>
	<ProjectPage :id="id" @language="change" />
</template>
