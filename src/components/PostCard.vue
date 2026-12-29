<script setup lang="ts">
import { onBeforeUnmount, ref, useTemplateRef } from 'vue';
import { useText } from '../i18n';
import { sound } from '../sound';
import SpringButton from './SpringButton.vue';

/** The picture of a card, just out of the oven, and the ways there are to take it somewhere else. */
export interface Sent {
	/** The name of the file, without the extension. */
	name: string;
	alt: string;
	/** What goes with it in a message. */
	text: string;
}

const emit = defineEmits<{ closed: [] }>();
const { t } = useText();
const dialog = useTemplateRef<HTMLDialogElement>('dialog');
const url = ref('');
const sent = ref<Sent>({ name: '', alt: '', text: '' });
const sends = ref(false);
const copies = ref(false);
const status = ref('');
/** Inside another page the buttons may not be allowed to do anything. */
const framed = window.top !== window;
let paper: HTMLCanvasElement;
let file: File;

const blob = (type: string, quality?: number) => new Promise<Blob>((resolve, reject) => paper.toBlob(b => (b ? resolve(b) : reject(new Error('no picture'))), type, quality));

async function open(picture: HTMLCanvasElement, about: Sent) {
	paper = picture;
	sent.value = about;
	status.value = '';
	file = new File([await blob('image/jpeg', 0.92)], `${about.name}.jpg`, { type: 'image/jpeg' });
	URL.revokeObjectURL(url.value);
	url.value = URL.createObjectURL(file);
	sends.value = Boolean(navigator.canShare?.({ files: [file] }));
	copies.value = typeof ClipboardItem !== 'undefined' && Boolean(navigator.clipboard?.write);
	dialog.value!.showModal();
	sound.click();
	sound.swish();
}

async function send() {
	try {
		await navigator.share({ files: [file], text: sent.value.text });
	} catch (error) {
		/* Changing your mind is fine */
		if ((error as Error).name !== 'AbortError') {
			status.value = t.value.share.failed;
		}
	}
}

async function copy() {
	try {
		/* A promise and not the picture itself, because Safari only lets it in if it is asked for right away */
		await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob('image/png') })]);
		status.value = t.value.share.copied;
		sound.pop();
	} catch {
		status.value = t.value.share.failed;
	}
}

onBeforeUnmount(() => URL.revokeObjectURL(url.value));
defineExpose({ open });
</script>

<template>
	<dialog ref="dialog" class="postcard" :aria-label="t.share.name" @click.self="dialog!.close()" @close="emit('closed')">
		<img v-if="url" :key="url" class="postcard__picture" :src="url" :alt="sent.alt" width="1080" height="1350">
		<div class="postcard__buttons">
			<SpringButton v-if="sends" @click="send">{{ t.share.send }}</SpringButton>
			<SpringButton :color="sends ? 'ink' : 'yellow'" :href="url" :download="`${sent.name}.jpg`">{{ t.share.save }}</SpringButton>
			<SpringButton v-if="copies" color="ink" @click="copy">{{ t.share.copy }}</SpringButton>
		</div>
		<p class="postcard__status" role="status">{{ status || (framed ? t.share.framed : '') }}</p>
		<button type="button" class="zoom__close" :aria-label="t.share.shut" @click="dialog!.close()"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
	</dialog>
</template>
