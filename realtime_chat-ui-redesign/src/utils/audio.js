let activeAudioElement = null;

export function handleAudioPlay(event) {
  const currentAudio = event.currentTarget;
  const previousAudio = activeAudioElement;

  activeAudioElement = currentAudio;

  if (previousAudio && previousAudio !== currentAudio) {
    previousAudio.pause();
  }
}

export function stopActiveAudio() {
  if (activeAudioElement) {
    activeAudioElement.pause();
    activeAudioElement.currentTime = 0;
    activeAudioElement = null;
  }
}