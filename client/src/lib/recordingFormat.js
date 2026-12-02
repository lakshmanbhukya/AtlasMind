const extensions = new Map([
    ['audio/webm', 'webm'], ['video/webm', 'webm'],
    ['audio/mp4', 'mp4'], ['video/mp4', 'mp4'],
    ['audio/m4a', 'm4a'], ['audio/x-m4a', 'm4a'],
    ['audio/ogg', 'ogg'],
    ['audio/wav', 'wav'], ['audio/wave', 'wav'],
    ['audio/mpeg', 'mp3'], ['audio/mp3', 'mp3'],
    ['audio/flac', 'flac'],
]);

export function recordingExtension(mimeType) {
    return extensions.get(mimeType?.split(';')[0].trim().toLowerCase());
}

export function preferredRecordingType(MediaRecorder) {
    return ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/ogg']
        .find((type) => MediaRecorder.isTypeSupported?.(type));
}
