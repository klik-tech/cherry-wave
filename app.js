/**
 * AntiGravity - Binaural Beats Generator
 * 바이노럴 비트 기반 브레인웨이브 시각화 애플리케이션
 */

class BinauralBeatsGenerator {
    constructor() {
        // DOM 요소
        this.canvas = document.getElementById('visualizer');
        this.ctx = this.canvas.getContext('2d');
        this.playBtn = document.getElementById('playBtn');
        this.playIcon = document.getElementById('playIcon');
        this.playText = document.getElementById('playText');
        this.statusText = document.getElementById('statusText');
        this.beatFreqValue = document.getElementById('beatFreqValue');
        this.modeValue = document.getElementById('modeValue');
        this.volumeSlider = document.getElementById('volumeSlider');
        this.volumeValue = document.getElementById('volumeValue');
        this.soundToggle = document.getElementById('soundToggle');
        this.toggleIcon = document.getElementById('toggleIcon');
        this.toggleText = document.getElementById('toggleText');

        // 오디오 관련 변수
        this.audioContext = null;
        this.analyser = null;
        this.leftOscillator = null;
        this.rightOscillator = null;
        this.leftGain = null;
        this.rightGain = null;
        this.masterGain = null;
        this.merger = null;
        this.animationId = null;

        // 상태
        this.isPlaying = false;
        this.isSoundOn = false;

        // 브레인웨이브 모드 설정
        this.brainwaveModes = {
            alpha: { beatFreq: 10, baseFreq: 200, name: 'Alpha' },
            beta: { beatFreq: 16, baseFreq: 200, name: 'Beta' },
            theta: { beatFreq: 6, baseFreq: 200, name: 'Theta' },
            delta: { beatFreq: 2, baseFreq: 200, name: 'Delta' }
        };

        // 설정
        this.settings = {
            mode: 'alpha',
            volume: 0.1 // 매우 낮은 볼륨으로 시작
        };

        // 캔버스 크기 설정
        this.resizeCanvas();

        // 이벤트 리스너 설정
        this.initEventListeners();

        // 배경 파티클 생성
        this.createParticles();

        // 초기 캔버스 그리기
        this.drawIdleState();

        // 초기 UI 업데이트
        this.updateModeDisplay();
    }

    /**
     * 캔버스 크기를 컨테이너에 맞게 조정
     */
    resizeCanvas() {
        const container = this.canvas.parentElement;
        const rect = container.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;

        this.canvas.width = rect.width * dpr;
        this.canvas.height = 240 * dpr;
        this.canvas.style.width = rect.width + 'px';
        this.canvas.style.height = '240px';

        this.ctx.scale(dpr, dpr);
        this.canvasWidth = rect.width;
        this.canvasHeight = 240;
    }

    /**
     * 이벤트 리스너 초기화
     */
    initEventListeners() {
        // 재생/정지 버튼 (시각화만)
        this.playBtn.addEventListener('click', () => this.toggleVisualization());

        // 사운드 ON/OFF 토글
        this.soundToggle.addEventListener('click', () => this.toggleSound());

        // 브레인웨이브 모드 버튼
        document.querySelectorAll('.brainwave-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.brainwave-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.settings.mode = btn.dataset.mode;
                this.updateModeDisplay();

                // 사운드가 켜져 있으면 새 모드로 재시작
                if (this.isSoundOn) {
                    this.stopBinauralBeats();
                    this.startBinauralBeats();
                }
            });
        });

        // 볼륨 슬라이더
        this.volumeSlider.addEventListener('input', (e) => {
            this.settings.volume = e.target.value / 100;
            this.volumeValue.textContent = e.target.value + '%';

            if (this.masterGain) {
                this.masterGain.gain.setValueAtTime(this.settings.volume, this.audioContext.currentTime);
            }
        });

        // 윈도우 리사이즈
        window.addEventListener('resize', () => {
            this.resizeCanvas();
            if (!this.isPlaying) {
                this.drawIdleState();
            }
        });
    }

    /**
     * 모드 표시 업데이트
     */
    updateModeDisplay() {
        const mode = this.brainwaveModes[this.settings.mode];
        this.beatFreqValue.textContent = mode.beatFreq + ' Hz';
        this.modeValue.textContent = mode.name;
    }

    /**
     * 벚꽃잎 파티클 생성
     */
    createParticles() {
        const container = document.getElementById('particles');
        if (!container) return;

        const petalCount = 250; // 10배 증가
        const sizes = ['size-xs', 'size-sm', 'size-md', 'size-lg', 'size-xl'];

        for (let i = 0; i < petalCount; i++) {
            const petal = document.createElement('div');
            petal.className = 'petal ' + sizes[Math.floor(Math.random() * sizes.length)];

            // 초기 위치 (화면 전체에 랜덤 분포)
            petal.style.left = Math.random() * 100 + '%';
            petal.style.top = (Math.random() * 100 - 20) + '%';

            // 낙하 시간 (느리게: 20~40초)
            const fallDuration = 20 + Math.random() * 20;
            petal.style.setProperty('--fall-duration', fallDuration + 's');

            // 좌우 흔들림 시간
            const swayDuration = 3 + Math.random() * 3;
            petal.style.setProperty('--sway-duration', swayDuration + 's');

            // 좌우 이동 거리
            const driftX = (Math.random() - 0.5) * 80;
            petal.style.setProperty('--drift-x', driftX + 'px');

            // 회전 각도
            const rotation = 180 + Math.random() * 360;
            petal.style.setProperty('--rotation', rotation + 'deg');

            // 애니메이션 딜레이 (시작 시점 분산)
            petal.style.animationDelay = Math.random() * 20 + 's, ' + Math.random() * 4 + 's';

            container.appendChild(petal);
        }
    }

    /**
     * 오디오 컨텍스트 초기화
     */
    initAudio() {
        if (!this.audioContext) {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }

        // 분석기 생성
        this.analyser = this.audioContext.createAnalyser();
        this.analyser.fftSize = 256;
        this.analyser.smoothingTimeConstant = 0.85;
    }

    /**
     * 바이노럴 비트 시작
     */
    startBinauralBeats() {
        this.initAudio();

        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }

        const mode = this.brainwaveModes[this.settings.mode];
        const baseFreq = mode.baseFreq;
        const beatFreq = mode.beatFreq;

        // 왼쪽 채널 주파수 (기본 주파수)
        const leftFreq = baseFreq;
        // 오른쪽 채널 주파수 (기본 주파수 + 비트 주파수)
        const rightFreq = baseFreq + beatFreq;

        // 스테레오 채널 분리를 위한 노드 생성
        this.merger = this.audioContext.createChannelMerger(2);
        this.masterGain = this.audioContext.createGain();

        // 왼쪽 오실레이터
        this.leftOscillator = this.audioContext.createOscillator();
        this.leftGain = this.audioContext.createGain();
        this.leftOscillator.type = 'sine';
        this.leftOscillator.frequency.setValueAtTime(leftFreq, this.audioContext.currentTime);
        this.leftGain.gain.setValueAtTime(1, this.audioContext.currentTime);

        // 오른쪽 오실레이터
        this.rightOscillator = this.audioContext.createOscillator();
        this.rightGain = this.audioContext.createGain();
        this.rightOscillator.type = 'sine';
        this.rightOscillator.frequency.setValueAtTime(rightFreq, this.audioContext.currentTime);
        this.rightGain.gain.setValueAtTime(1, this.audioContext.currentTime);

        // 연결: 왼쪽 -> 채널 0, 오른쪽 -> 채널 1
        this.leftOscillator.connect(this.leftGain);
        this.leftGain.connect(this.merger, 0, 0);

        this.rightOscillator.connect(this.rightGain);
        this.rightGain.connect(this.merger, 0, 1);

        // 머저 -> 마스터 볼륨 -> 분석기 -> 출력
        this.merger.connect(this.masterGain);
        this.masterGain.connect(this.analyser);
        this.analyser.connect(this.audioContext.destination);

        // 마스터 볼륨 설정
        this.masterGain.gain.setValueAtTime(this.settings.volume, this.audioContext.currentTime);

        // 오실레이터 시작
        this.leftOscillator.start();
        this.rightOscillator.start();
    }

    /**
     * 바이노럴 비트 정지
     */
    stopBinauralBeats() {
        if (this.leftOscillator) {
            this.leftOscillator.stop();
            this.leftOscillator.disconnect();
            this.leftOscillator = null;
        }
        if (this.rightOscillator) {
            this.rightOscillator.stop();
            this.rightOscillator.disconnect();
            this.rightOscillator = null;
        }
        if (this.leftGain) {
            this.leftGain.disconnect();
            this.leftGain = null;
        }
        if (this.rightGain) {
            this.rightGain.disconnect();
            this.rightGain = null;
        }
        if (this.merger) {
            this.merger.disconnect();
            this.merger = null;
        }
        if (this.masterGain) {
            this.masterGain.disconnect();
            this.masterGain = null;
        }
    }

    /**
     * 사운드 토글
     */
    toggleSound() {
        if (!this.isSoundOn) {
            // 사운드 켜기
            this.startBinauralBeats();
            this.soundToggle.classList.add('active');
            this.toggleIcon.textContent = '🔊';
            this.toggleText.textContent = 'Sound ON';
            this.isSoundOn = true;

            // 시각화도 시작
            if (!this.isPlaying) {
                this.startVisualization();
            }
        } else {
            // 사운드 끄기
            this.stopBinauralBeats();
            this.soundToggle.classList.remove('active');
            this.toggleIcon.textContent = '🔇';
            this.toggleText.textContent = 'Sound OFF';
            this.isSoundOn = false;
        }
    }

    /**
     * 시각화 토글
     */
    toggleVisualization() {
        if (!this.isPlaying) {
            this.startVisualization();
        } else {
            this.stopVisualization();
        }
    }

    /**
     * 시각화 시작
     */
    startVisualization() {
        this.initAudio();

        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }

        // 사운드가 없어도 시각화는 작동 (시뮬레이션)
        this.draw();

        // UI 업데이트
        this.playBtn.classList.add('playing');
        this.playIcon.textContent = '■';
        this.playText.textContent = 'Stop Visualization';
        this.statusText.textContent = 'Running';
        this.statusText.className = 'info-value status-playing';
        this.isPlaying = true;
    }

    /**
     * 시각화 정지
     */
    stopVisualization() {
        cancelAnimationFrame(this.animationId);

        // 사운드도 정지
        if (this.isSoundOn) {
            this.toggleSound();
        }

        // UI 업데이트
        this.playBtn.classList.remove('playing');
        this.playIcon.textContent = '▶';
        this.playText.textContent = 'Start Visualization';
        this.statusText.textContent = 'Ready';
        this.statusText.className = 'info-value status-ready';
        this.isPlaying = false;

        // 아이들 상태로 그리기
        this.drawIdleState();
    }

    /**
     * 메인 드로잉 함수
     */
    draw() {
        this.animationId = requestAnimationFrame(() => this.draw());

        let dataArray;

        if (this.isSoundOn && this.analyser) {
            // 실제 오디오 데이터 사용
            const bufferLength = this.analyser.frequencyBinCount;
            dataArray = new Uint8Array(bufferLength);
            this.analyser.getByteFrequencyData(dataArray);
        } else {
            // 시뮬레이션 데이터 생성
            dataArray = this.generateSimulatedData();
        }

        this.drawBinauralVisualization(dataArray);
    }

    /**
     * 시뮬레이션 데이터 생성
     */
    generateSimulatedData() {
        const mode = this.brainwaveModes[this.settings.mode];
        const time = Date.now() / 1000;
        const beatFreq = mode.beatFreq;
        const bufferLength = 128;
        const dataArray = new Uint8Array(bufferLength);

        for (let i = 0; i < bufferLength; i++) {
            // 바이노럴 비트 주파수에 맞춘 시뮬레이션
            const wave1 = Math.sin(time * beatFreq * 0.5 + i * 0.1) * 0.5 + 0.5;
            const wave2 = Math.sin(time * beatFreq * 0.3 + i * 0.15) * 0.3 + 0.5;
            const wave3 = Math.sin(time * 2 + i * 0.05) * 0.2 + 0.5;

            dataArray[i] = Math.floor((wave1 * wave2 + wave3) * 128);
        }

        return dataArray;
    }

    /**
     * 바이노럴 비트 시각화 - 밝은 테마 다중 레이어 웨이브
     */
    drawBinauralVisualization(dataArray) {
        const bufferLength = dataArray.length;

        // 밝은 배경 그리기
        const bgGradient = this.ctx.createLinearGradient(0, 0, 0, this.canvasHeight);
        bgGradient.addColorStop(0, '#fffcfa');
        bgGradient.addColorStop(0.5, '#fff8f6');
        bgGradient.addColorStop(1, '#fff5f3');
        this.ctx.fillStyle = bgGradient;
        this.ctx.fillRect(0, 0, this.canvasWidth, this.canvasHeight);

        // 모드별 부드러운 색상 (로즈, 소프트 퍼플, 라이트 골드)
        const modeColors = {
            alpha: { colors: ['rgba(212, 165, 165, 0.4)', 'rgba(200, 150, 170, 0.35)', 'rgba(180, 140, 160, 0.3)'] },
            beta: { colors: ['rgba(212, 180, 140, 0.4)', 'rgba(200, 165, 130, 0.35)', 'rgba(190, 155, 120, 0.3)'] },
            theta: { colors: ['rgba(180, 160, 200, 0.4)', 'rgba(170, 150, 190, 0.35)', 'rgba(160, 140, 180, 0.3)'] },
            delta: { colors: ['rgba(160, 180, 200, 0.4)', 'rgba(150, 170, 190, 0.35)', 'rgba(140, 160, 180, 0.3)'] }
        };

        const colorConfig = modeColors[this.settings.mode];
        const centerY = this.canvasHeight / 2;
        const time = Date.now() / 1000;
        const mode = this.brainwaveModes[this.settings.mode];

        // 5개의 부드러운 곡선 웨이브 레이어 그리기
        const waveCount = 5;
        for (let w = 0; w < waveCount; w++) {
            const offset = (w - 2) * 15; // -30, -15, 0, 15, 30
            const alpha = 0.15 + (waveCount - w) * 0.08;
            const lineWidth = 1 + (waveCount - w) * 0.3;
            const phaseOffset = w * 0.5;

            this.ctx.beginPath();
            for (let i = 0; i <= bufferLength; i++) {
                const x = (i / bufferLength) * this.canvasWidth;
                const dataVal = dataArray[Math.min(i, bufferLength - 1)] / 255;
                const wave = Math.sin(time * mode.beatFreq * 0.3 + i * 0.08 + phaseOffset) * 0.5 + 0.5;
                const amplitude = (dataVal * wave) * (this.canvasHeight * 0.25);
                const y = centerY + offset + Math.sin(x * 0.02 + time + phaseOffset) * amplitude;

                if (i === 0) {
                    this.ctx.moveTo(x, y);
                } else {
                    // 부드러운 곡선
                    const prevX = ((i - 1) / bufferLength) * this.canvasWidth;
                    const cpX = (prevX + x) / 2;
                    this.ctx.quadraticCurveTo(prevX, this.ctx.currentY || y, cpX, y);
                }
            }

            // 그라데이션 색상
            const gradient = this.ctx.createLinearGradient(0, 0, this.canvasWidth, 0);
            gradient.addColorStop(0, 'transparent');
            gradient.addColorStop(0.2, colorConfig.colors[w % 3]);
            gradient.addColorStop(0.5, colorConfig.colors[(w + 1) % 3]);
            gradient.addColorStop(0.8, colorConfig.colors[(w + 2) % 3]);
            gradient.addColorStop(1, 'transparent');

            this.ctx.strokeStyle = gradient;
            this.ctx.lineWidth = lineWidth;
            this.ctx.lineCap = 'round';
            this.ctx.lineJoin = 'round';
            this.ctx.stroke();
        }

        // 중앙 원 (은은한 펄스)
        const pulseIntensity = Math.sin(time * mode.beatFreq * 0.5) * 0.3 + 0.7;
        const circleGradient = this.ctx.createRadialGradient(
            this.canvasWidth / 2, centerY, 0,
            this.canvasWidth / 2, centerY, 35 + pulseIntensity * 15
        );
        circleGradient.addColorStop(0, `rgba(212, 165, 165, ${pulseIntensity * 0.15})`);
        circleGradient.addColorStop(0.5, `rgba(200, 180, 180, ${pulseIntensity * 0.1})`);
        circleGradient.addColorStop(1, 'transparent');

        this.ctx.fillStyle = circleGradient;
        this.ctx.beginPath();
        this.ctx.arc(this.canvasWidth / 2, centerY, 35 + pulseIntensity * 15, 0, Math.PI * 2);
        this.ctx.fill();
    }

    /**
     * 아이들 상태 그리기 - 밝은 테마
     */
    drawIdleState() {
        // 밝은 배경
        const bgGradient = this.ctx.createLinearGradient(0, 0, 0, this.canvasHeight);
        bgGradient.addColorStop(0, '#fffcfa');
        bgGradient.addColorStop(1, '#fff5f3');
        this.ctx.fillStyle = bgGradient;
        this.ctx.fillRect(0, 0, this.canvasWidth, this.canvasHeight);

        // 중앙 텍스트
        this.ctx.fillStyle = 'rgba(90, 74, 74, 0.3)';
        this.ctx.font = '16px Outfit';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText('Press Start to Begin', this.canvasWidth / 2, this.canvasHeight / 2);

        // 데코레이션 라인
        const lineY = this.canvasHeight / 2;
        const gradient = this.ctx.createLinearGradient(0, 0, this.canvasWidth, 0);
        gradient.addColorStop(0, 'transparent');
        gradient.addColorStop(0.3, 'rgba(212, 165, 165, 0.3)');
        gradient.addColorStop(0.5, 'rgba(212, 165, 165, 0.5)');
        gradient.addColorStop(0.7, 'rgba(212, 165, 165, 0.3)');
        gradient.addColorStop(1, 'transparent');

        this.ctx.strokeStyle = gradient;
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        this.ctx.moveTo(0, lineY + 30);
        this.ctx.lineTo(this.canvasWidth, lineY + 30);
        this.ctx.stroke();
    }
}

// 앱 초기화
document.addEventListener('DOMContentLoaded', () => {
    new BinauralBeatsGenerator();
});
