(function() {
    let mediaRecorder = null;
    let recordedChunks = [];
    let screenStream = null;
    let micStream = null;
    let mixStream = null;
    
    let timerInterval = null;
    let startTime = 0;
    let elapsedTime = 0;
    let totalBytesRecorded = 0;

    let activeMicStream = null;
    let visualAudioCtx = null;
    let analyser = null;
    let dataArray = null;
    let sourceNode = null;
    let animationFrameId = null;
    let visualLevel = 0;

    const micToggle = document.getElementById('mic-toggle');
    const systemAudioToggle = document.getElementById('system-audio-toggle');
    const gridToggle = document.getElementById('grid-toggle');
    const soundToggle = document.getElementById('sound-toggle');
    
    const micStatus = document.getElementById('mic-status');
    const statusPill = document.getElementById('status-pill');
    const timerDisplay = document.getElementById('timer');
    const recIndicator = document.getElementById('rec-indicator');
    const viewportOverlay = document.getElementById('viewport-overlay');
    const overlayTitle = document.getElementById('overlay-title');
    const overlayText = document.getElementById('overlay-text');
    const previewVideo = document.getElementById('preview-video');
    const playbackVideo = document.getElementById('playback-video');
    const filenameInput = document.getElementById('filename-input');
    const cameraGrid = document.getElementById('camera-grid');
    const vuDrawer = document.getElementById('vu-drawer');

    const metadataCard = document.getElementById('metadata-card');
    const metaRes = document.getElementById('meta-res');
    const metaFormat = document.getElementById('meta-format');
    const metaSize = document.getElementById('meta-size');
    const metaTracks = document.getElementById('meta-tracks');

    const btnStart = document.getElementById('btn-start');
    const btnPause = document.getElementById('btn-pause');
    const btnResume = document.getElementById('btn-resume');
    const btnStop = document.getElementById('btn-stop');
    const btnDownload = document.getElementById('btn-download');
    const btnReset = document.getElementById('btn-reset');
    const recStateControls = document.getElementById('rec-state-controls');
    const exportControls = document.getElementById('export-controls');

    function playUISound(type) {
        if (!soundToggle.checked) return;
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            const ctx = new AudioCtx();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            
            osc.connect(gain);
            gain.connect(ctx.destination);
            const now = ctx.currentTime;
            
            if (type === 'start') {
                osc.type = 'sine';
                osc.frequency.setValueAtTime(420, now);
                osc.frequency.setValueAtTime(600, now + 0.08);
                gain.gain.setValueAtTime(0, now);
                gain.gain.linearRampToValueAtTime(0.08, now + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
                osc.start(now);
                osc.stop(now + 0.22);
            } else if (type === 'stop') {
                osc.type = 'sine';
                osc.frequency.setValueAtTime(540, now);
                osc.frequency.setValueAtTime(320, now + 0.1);
                gain.gain.setValueAtTime(0, now);
                gain.gain.linearRampToValueAtTime(0.08, now + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
                osc.start(now);
                osc.stop(now + 0.27);
            } else if (type === 'pause') {
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(500, now);
                gain.gain.setValueAtTime(0, now);
                gain.gain.linearRampToValueAtTime(0.06, now + 0.01);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
                osc.start(now);
                osc.stop(now + 0.08);
            } else if (type === 'resume') {
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(400, now);
                osc.frequency.setValueAtTime(520, now + 0.04);
                gain.gain.setValueAtTime(0, now);
                gain.gain.linearRampToValueAtTime(0.06, now + 0.01);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
                osc.start(now);
                osc.stop(now + 0.08);
            }
        } catch (e) {
            console.warn(e);
        }
    }

    function loadSavedSettings() {
        const savedMic = localStorage.getItem('streamcast_record_mic') === 'true';
        const savedSystem = localStorage.getItem('streamcast_record_system') !== 'false';
        const savedGrid = localStorage.getItem('streamcast_camera_grid') === 'true';
        const savedSound = localStorage.getItem('streamcast_sound_fx') !== 'false';
        
        micToggle.checked = savedMic;
        systemAudioToggle.checked = savedSystem;
        gridToggle.checked = savedGrid;
        soundToggle.checked = savedSound;
        
        if (savedMic) {
            vuDrawer.classList.remove('collapsed');
            setupMicrophone();
        } else {
            vuDrawer.classList.add('collapsed');
            drawFlatVU();
        }

        if (savedGrid) {
            cameraGrid.classList.remove('hidden');
        } else {
            cameraGrid.classList.add('hidden');
        }
    }

    function drawFlatVU() {
        const leds = document.querySelectorAll('.led');
        leds.forEach(led => led.classList.remove('active'));
        document.getElementById('vu-db-val').textContent = '-60 dB';
    }

    async function setupMicrophone() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            micToggle.checked = false;
            return;
        }
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            activeMicStream = stream;
            
            micStatus.textContent = 'Active';
            micStatus.className = 'status-badge active';

            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            visualAudioCtx = new AudioCtx();
            analyser = visualAudioCtx.createAnalyser();
            analyser.fftSize = 256;
            
            sourceNode = visualAudioCtx.createMediaStreamSource(stream);
            sourceNode.connect(analyser);
            
            dataArray = new Uint8Array(analyser.frequencyBinCount);
            drawVUMeter();
        } catch (err) {
            console.warn(err);
            alert("Microphone access failed: " + (err.message || err));
            micToggle.checked = false;
            localStorage.setItem('streamcast_record_mic', 'false');
            vuDrawer.classList.add('collapsed');
            updateMicStateUI(false);
        }
    }

    function stopMicrophone() {
        if (activeMicStream) {
            activeMicStream.getTracks().forEach(track => track.stop());
            activeMicStream = null;
        }
        if (animationFrameId) {
            cancelAnimationFrame(animationFrameId);
            animationFrameId = null;
        }
        if (visualAudioCtx && visualAudioCtx.state !== 'closed') {
            visualAudioCtx.close();
        }
        updateMicStateUI(false);
        drawFlatVU();
    }

    function updateMicStateUI(isActive) {
        if (isActive) {
            micStatus.textContent = 'Active';
            micStatus.className = 'status-badge active';
        } else {
            micStatus.textContent = 'Inactive';
            micStatus.className = 'status-badge inactive';
        }
    }

    function drawVUMeter() {
        if (!activeMicStream || !analyser) {
            drawFlatVU();
            return;
        }
        animationFrameId = requestAnimationFrame(drawVUMeter);
        
        analyser.getByteTimeDomainData(dataArray);
        
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
            const val = (dataArray[i] - 128) / 128;
            sum += val * val;
        }
        
        const rms = Math.sqrt(sum / dataArray.length);
        const db = 20 * Math.log10(rms + 1e-6);
        
        const minDb = -50;
        const maxDb = 0;
        let numLeds = 0;
        if (db > minDb) {
            numLeds = Math.round(((db - minDb) / (maxDb - minDb)) * 12);
        }
        numLeds = Math.max(0, Math.min(12, numLeds));

        if (numLeds > visualLevel) {
            visualLevel = numLeds;
        } else {
            visualLevel = Math.max(0, visualLevel - 0.4);
        }

        const leds = document.querySelectorAll('.led');
        leds.forEach((led, idx) => {
            if (idx < Math.round(visualLevel)) {
                led.classList.add('active');
            } else {
                led.classList.remove('active');
            }
        });

        const roundedDb = Math.round(db);
        document.getElementById('vu-db-val').textContent = roundedDb < -60 ? '-60 dB' : `${roundedDb} dB`;
    }

    micToggle.addEventListener('change', async (e) => {
        const checked = e.target.checked;
        localStorage.setItem('streamcast_record_mic', checked ? 'true' : 'false');
        if (checked) {
            vuDrawer.classList.remove('collapsed');
            await setupMicrophone();
        } else {
            vuDrawer.classList.add('collapsed');
            stopMicrophone();
        }
    });

    systemAudioToggle.addEventListener('change', (e) => {
        localStorage.setItem('streamcast_record_system', e.target.checked ? 'true' : 'false');
    });

    gridToggle.addEventListener('change', (e) => {
        const checked = e.target.checked;
        localStorage.setItem('streamcast_camera_grid', checked ? 'true' : 'false');
        if (checked) {
            cameraGrid.classList.remove('hidden');
        } else {
            cameraGrid.classList.add('hidden');
        }
    });

    soundToggle.addEventListener('change', (e) => {
        localStorage.setItem('streamcast_sound_fx', e.target.checked ? 'true' : 'false');
    });

    function updateStatus(state) {
        statusPill.textContent = state;
        statusPill.className = `status-pill ${state}`;
    }

    function startTimer() {
        timerInterval = setInterval(() => {
            const delta = elapsedTime + (Date.now() - startTime);
            timerDisplay.textContent = formatTime(delta);
        }, 200);
    }

    function stopTimer() {
        if (timerInterval) {
            clearInterval(timerInterval);
            timerInterval = null;
        }
    }

    function formatTime(ms) {
        const secs = Math.floor(ms / 1000);
        const h = Math.floor(secs / 3600);
        const m = Math.floor((secs % 3600) / 60);
        const s = secs % 60;
        const pad = (n) => String(n).padStart(2, '0');
        return `${pad(h)}:${pad(m)}:${pad(s)}`;
    }

    function formatBytes(bytes) {
        if (bytes === 0) return '0.00 MB';
        const mb = bytes / (1024 * 1024);
        return `${mb.toFixed(2)} MB`;
    }

    async function startRecording() {
        recordedChunks = [];
        totalBytesRecorded = 0;
        metaSize.textContent = '0.00 MB';

        const hasMic = micToggle.checked;
        const hasSystem = systemAudioToggle.checked;

        try {
            screenStream = await navigator.mediaDevices.getDisplayMedia({
                video: { cursor: "always" },
                audio: hasSystem
            });

            playUISound('start');

            if (hasMic) {
                if (activeMicStream && activeMicStream.active) {
                    micStream = activeMicStream;
                } else {
                    micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
                    activeMicStream = micStream;
                    updateMicStateUI(true);
                }
            } else {
                micStream = null;
            }

            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            const mixContext = new AudioCtx();
            const dest = mixContext.createMediaStreamDestination();
            let isMixed = false;

            if (hasSystem && screenStream.getAudioTracks().length > 0) {
                const src = mixContext.createMediaStreamSource(new MediaStream([screenStream.getAudioTracks()[0]]));
                src.connect(dest);
                isMixed = true;
            }

            if (hasMic && micStream && micStream.getAudioTracks().length > 0) {
                const src = mixContext.createMediaStreamSource(new MediaStream([micStream.getAudioTracks()[0]]));
                src.connect(dest);
                isMixed = true;
            }

            const combinedTracks = [screenStream.getVideoTracks()[0]];
            if (isMixed) {
                if (mixContext.state === 'suspended') {
                    await mixContext.resume();
                }
                dest.stream.getAudioTracks().forEach(track => combinedTracks.push(track));
            }

            mixStream = new MediaStream(combinedTracks);

            const hasAudioTracks = mixStream.getAudioTracks().length > 0;
            let mimeType = hasAudioTracks ? 'video/webm;codecs=vp9,opus' : 'video/webm;codecs=vp9';
            
            if (!MediaRecorder.isTypeSupported(mimeType)) {
                mimeType = hasAudioTracks ? 'video/webm;codecs=vp8,opus' : 'video/webm;codecs=vp8';
                if (!MediaRecorder.isTypeSupported(mimeType)) {
                    mimeType = 'video/webm';
                }
            }

            mediaRecorder = new MediaRecorder(mixStream, { mimeType });
            
            mediaRecorder.ondataavailable = (e) => {
                if (e.data && e.data.size > 0) {
                    recordedChunks.push(e.data);
                    totalBytesRecorded += e.data.size;
                    metaSize.textContent = formatBytes(totalBytesRecorded);
                }
            };

            mediaRecorder.onstop = handleRecordingStopped;

            screenStream.getVideoTracks()[0].addEventListener('ended', stopRecording);

            // Populate Metadata
            const settings = screenStream.getVideoTracks()[0].getSettings();
            metaRes.textContent = `${settings.width || '—'}x${settings.height || '—'}`;
            metaFormat.textContent = options.mimeType.split(';')[0].replace('video/', '');
            metaTracks.textContent = mixStream.getTracks().map(t => t.kind).join(' + ');
            metadataCard.classList.remove('hidden');

            viewportOverlay.classList.add('fade-out');
            previewVideo.classList.remove('hidden');
            playbackVideo.classList.add('hidden');
            previewVideo.srcObject = screenStream;
            previewVideo.play();

            recIndicator.classList.add('active');
            btnStart.classList.add('hidden');
            recStateControls.classList.remove('hidden');
            btnPause.classList.remove('hidden');
            btnResume.classList.add('hidden');
            exportControls.classList.add('hidden');
            timerDisplay.classList.remove('paused');
            
            updateStatus('recording');

            mediaRecorder.start(1000);
            startTime = Date.now();
            elapsedTime = 0;
            startTimer();

        } catch (err) {
            console.error(err);
            alert("Recording failed to start: " + (err.message || err));
            resetAppUI();
        }
    }

    function stopRecording() {
        if (mediaRecorder && mediaRecorder.state !== 'inactive') {
            playUISound('stop');
            mediaRecorder.stop();
        }
    }

    function pauseRecording() {
        if (mediaRecorder && mediaRecorder.state === 'recording') {
            playUISound('pause');
            mediaRecorder.pause();
            stopTimer();
            elapsedTime += Date.now() - startTime;
            updateStatus('paused');
            timerDisplay.classList.add('paused');
            btnPause.classList.add('hidden');
            btnResume.classList.remove('hidden');
        }
    }

    function resumeRecording() {
        if (mediaRecorder && mediaRecorder.state === 'paused') {
            playUISound('resume');
            mediaRecorder.resume();
            startTime = Date.now();
            startTimer();
            updateStatus('recording');
            timerDisplay.classList.remove('paused');
            btnResume.classList.add('hidden');
            btnPause.classList.remove('hidden');
        }
    }

    function handleRecordingStopped() {
        if (screenStream) {
            screenStream.getTracks().forEach(track => track.stop());
        }
        stopTimer();

        const recordedBlob = new Blob(recordedChunks, { type: 'video/webm' });
        window.currentBlob = recordedBlob;

        playbackVideo.src = URL.createObjectURL(recordedBlob);
        playbackVideo.classList.remove('hidden');
        
        previewVideo.classList.add('hidden');
        previewVideo.srcObject = null;

        viewportOverlay.classList.remove('fade-out');
        overlayTitle.textContent = "Capture complete";
        overlayText.textContent = "Your screen recording is prepared. Preview above or download the file.";
        
        const icon = viewportOverlay.querySelector('.start-prompt-icon');
        if (icon) {
            icon.className = 'fa-solid fa-circle-check start-prompt-icon';
            icon.style.background = 'var(--success-grad)';
            icon.style.webkitBackgroundClip = 'text';
        }

        recIndicator.classList.remove('active');
        recStateControls.classList.add('hidden');
        exportControls.classList.remove('hidden');
        timerDisplay.classList.remove('paused');

        updateStatus('ready');
    }

    function downloadRecording() {
        if (!window.currentBlob) return;

        const url = URL.createObjectURL(window.currentBlob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        
        let customName = filenameInput.value.trim();
        if (!customName) {
            const timestamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
            customName = `streamcast_${timestamp}`;
        }
        a.download = `${customName}.webm`;
        
        document.body.appendChild(a);
        a.click();
        
        setTimeout(() => {
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
        }, 120);
    }

    function resetAppUI() {
        stopTimer();
        elapsedTime = 0;
        totalBytesRecorded = 0;
        timerDisplay.textContent = '00:00:00';

        if (screenStream) {
            screenStream.getTracks().forEach(track => track.stop());
            screenStream = null;
        }
        if (micStream && micStream !== activeMicStream) {
            micStream.getTracks().forEach(track => track.stop());
            micStream = null;
        }

        window.currentBlob = null;
        recordedChunks = [];

        playbackVideo.src = '';
        playbackVideo.classList.add('hidden');
        previewVideo.srcObject = null;
        previewVideo.classList.add('hidden');
        metadataCard.classList.add('hidden');
        timerDisplay.classList.remove('paused');

        viewportOverlay.classList.remove('fade-out');
        overlayTitle.textContent = "Ready for capture";
        overlayText.innerHTML = 'Click "Start Recording" or press <kbd>R</kbd> to begin desktop recording.';
        
        const icon = viewportOverlay.querySelector('.start-prompt-icon');
        if (icon) {
            icon.className = 'fa-solid fa-circle-notch start-prompt-icon';
            icon.style.background = 'var(--primary-grad)';
            icon.style.webkitBackgroundClip = 'text';
        }

        recIndicator.classList.remove('active');
        btnStart.classList.remove('hidden');
        recStateControls.classList.add('hidden');
        exportControls.classList.add('hidden');

        updateStatus('idle');

        if (micToggle.checked && !activeMicStream) {
            setupMicrophone();
        }
    }

    function triggerKeycapVisual(key, isDown) {
        let elId = null;
        if (key === 'r') elId = 'key-r';
        else if (key === ' ' || key === 'spacebar') elId = 'key-space';
        else if (key === 'escape') elId = 'key-esc';
        
        if (elId) {
            const el = document.getElementById(elId);
            if (el) {
                if (isDown) {
                    el.classList.add('active-press');
                } else {
                    el.classList.remove('active-press');
                }
            }
        }
    }

    window.addEventListener('keydown', (e) => {
        if (document.activeElement === filenameInput) {
            return;
        }
        const key = e.key.toLowerCase();
        triggerKeycapVisual(key, true);
        
        if (key === 'r') {
            if (!btnStart.classList.contains('hidden')) {
                startRecording();
            }
        } else if (e.key === ' ' || key === 'spacebar') {
            e.preventDefault();
            if (mediaRecorder && mediaRecorder.state === 'recording') {
                pauseRecording();
            } else if (mediaRecorder && mediaRecorder.state === 'paused') {
                resumeRecording();
            }
        } else if (e.key === 'Escape') {
            if (mediaRecorder && (mediaRecorder.state === 'recording' || mediaRecorder.state === 'paused')) {
                stopRecording();
            }
        }
    });

    window.addEventListener('keyup', (e) => {
        const key = e.key.toLowerCase();
        triggerKeycapVisual(key, false);
    });

    window.addEventListener('load', loadSavedSettings);

    btnStart.addEventListener('click', startRecording);
    btnPause.addEventListener('click', pauseRecording);
    btnResume.addEventListener('click', resumeRecording);
    btnStop.addEventListener('click', stopRecording);
    btnDownload.addEventListener('click', downloadRecording);
    btnReset.addEventListener('click', resetAppUI);
})();
