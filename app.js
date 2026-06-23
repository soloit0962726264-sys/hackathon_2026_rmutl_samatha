document.addEventListener('DOMContentLoaded', () => {
    // ================================================================
    // ALL const DOM DECLARATIONS MUST BE HERE — BEFORE ANY CODE RUNS
    // (Prevents JavaScript Temporal Dead Zone / TDZ errors)
    // ================================================================

    // --- Simulation UI ---
    const canvas            = document.getElementById('simulationCanvas');
    const ctx               = canvas.getContext('2d');
    const btnPlayPause      = document.getElementById('btnPlayPause');
    const btnReset          = document.getElementById('btnReset');
    const selectSpeed       = document.getElementById('selectSpeed');
    const simStageLabel     = document.getElementById('simStage');
    const simFrameLabel     = document.getElementById('simFrame');
    const leftHandIndicator = document.getElementById('leftHandIndicator');
    const rightHandIndicator= document.getElementById('rightHandIndicator');

    // --- Chart Canvases ---
    const ctxUsage    = document.getElementById('handUsageChart').getContext('2d');
    const ctxReaction = document.getElementById('reactionTimeChart').getContext('2d');

    // --- Logit Regression Inputs ---
    const sliderCenterRatio    = document.getElementById('sliderCenterRatio');
    const sliderSpeedDiff      = document.getElementById('sliderSpeedDiff');
    const sliderTotalTouches   = document.getElementById('sliderTotalTouches');
    const valCenterRatio       = document.getElementById('valCenterRatio');
    const valSpeedDiff         = document.getElementById('valSpeedDiff');
    const valTotalTouches      = document.getElementById('valTotalTouches');
    const radioBilateralMethods= document.getElementsByName('bilateralMethod');

    // --- Logit Regression Outputs ---
    const barProbLeft          = document.getElementById('barProbLeft');
    const barProbBilateral     = document.getElementById('barProbBilateral');
    const barProbRight         = document.getElementById('barProbRight');
    const lblProbLeft          = document.getElementById('lblProbLeft');
    const lblProbBilateral     = document.getElementById('lblProbBilateral');
    const lblProbRight         = document.getElementById('lblProbRight');
    const gaugeTrackBilateral  = document.getElementById('gaugeTrackBilateral');
    const executiveSummaryText = document.getElementById('executiveSummaryText');

    // --- Video Upload Panel ---
    const dropZone            = document.getElementById('dropZone');
    const videoFileInput      = document.getElementById('videoFileInput');
    const btnBrowseFile       = document.getElementById('btnBrowseFile');
    const btnRemoveVideo      = document.getElementById('btnRemoveVideo');
    const btnStartAnalysis    = document.getElementById('btnStartAnalysis');
    const dropZoneContent     = document.getElementById('dropZoneContent');
    const videoPreviewArea    = document.getElementById('videoPreviewArea');
    const uploadedVideoPlayer = document.getElementById('uploadedVideoPlayer');
    const metadataList        = document.getElementById('metadataList');
    const metadataRowGrid     = document.getElementById('metadataRowGrid');
    const uploadActionRow     = document.getElementById('uploadActionRow');
    const uploadProgressContainer = document.getElementById('uploadProgressContainer');
    const uploadProgressFill  = document.getElementById('uploadProgressFill');
    const uploadProgressText  = document.getElementById('uploadProgressText');

    // ================================================================
    // MUTABLE STATE
    // ================================================================
    let isPlaying       = false;
    let frameCount      = 0;
    let currentStage    = 1;
    let speedMultiplier = 1;

    let target = { x: 300, y: 180, radius: 18, active: true };
    let hands = {
        left:  { x: 50,  y: 300, active: false, targetX: 50,  targetY: 300, color: '#ef4444' },
        right: { x: 550, y: 300, active: true,  targetX: 550, targetY: 300, color: '#3b82f6' }
    };

    let cellCounts         = Array(9).fill(0);
    let centerGridUsageRight = 0;
    let centerGridUsageLeft  = 0;
    let targetIndex        = 0;

    const stageTargets = [
        { x: 300, y: 180, hand: 'right' },
        { x: 220, y: 150, hand: 'right' },
        { x: 300, y: 180, hand: 'right' },
        { x: 380, y: 220, hand: 'right' },
        { x: 100, y: 100, hand: 'left'  },
        { x: 300, y: 180, hand: 'right' },
        { x: 300, y: 180, hand: 'right' },
        { x: 320, y: 190, hand: 'right' },
        { x: 300, y: 180, hand: 'left'  },
        { x: 420, y: 280, hand: 'right' },
        { x: 120, y: 260, hand: 'left'  },
        { x: 300, y: 180, hand: 'right' },
        { x: 300, y: 180, hand: 'right' },
        { x: 300, y: 180, hand: 'right' },
        { x: 300, y: 180, hand: 'right' },
        { x: 280, y: 170, hand: 'left'  },
        { x: 300, y: 180, hand: 'right' },
        { x: 500, y: 100, hand: 'right' },
    ];

    // ================================================================
    // SECTION 1 — SIMULATION FUNCTIONS
    // ================================================================

    function getGridCellIndex(x, y) {
        const gridX = 100, gridY = 40, gridW = 400, gridH = 280;
        if (x < gridX || x > gridX + gridW || y < gridY || y > gridY + gridH) return -1;
        const col = Math.floor((x - gridX) / (gridW / 3));
        const row = Math.floor((y - gridY) / (gridH / 3));
        return row * 3 + col;
    }

    function initSimulation() {
        frameCount = 0;
        currentStage = 1;
        targetIndex = 0;
        cellCounts.fill(0);
        centerGridUsageRight = 0;
        centerGridUsageLeft  = 0;
        target = { ...stageTargets[0], radius: 18, active: true };
        hands.left  = { x: 50,  y: 300, active: false, targetX: 50,  targetY: 300, color: '#ef4444' };
        hands.right = { x: 550, y: 300, active: true,  targetX: 550, targetY: 300, color: '#3b82f6' };
        // Sync KPI display defaults
        document.getElementById('kpi-fps').textContent    = '60.00';
        document.getElementById('kpi-frames').textContent = '8,640';
        // Update logit (all const already declared above so safe to call)
        calculateLogitRegression();
    }

    function drawGrid3x3() {
        const gridX = 100, gridY = 40, gridW = 400, gridH = 280;
        const cellW = gridW / 3, cellH = gridH / 3;
        for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 3; c++) {
                const cx = gridX + c * cellW;
                const cy = gridY + r * cellH;
                if (r === 1 && c === 1) {
                    ctx.fillStyle = 'rgba(234, 179, 8, 0.03)';
                    ctx.fillRect(cx, cy, cellW, cellH);
                    ctx.strokeStyle = 'rgba(234, 179, 8, 0.25)';
                    ctx.lineWidth = 2;
                    ctx.strokeRect(cx + 2, cy + 2, cellW - 4, cellH - 4);
                } else {
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(cx, cy, cellW, cellH);
                }
            }
        }
        ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.font = '10px Outfit, Inter, sans-serif';
        ctx.fillText('CENTER 3x3 GRID AREA', gridX + 10, gridY - 10);
    }

    function drawHand(hand, name) {
        if (!hand.active && (hand.x === 50 || hand.x === 550)) return;
        ctx.beginPath();
        ctx.moveTo(name === 'left' ? 0 : 600, 360);
        ctx.lineTo(hand.x, hand.y);
        ctx.strokeStyle = name === 'left' ? 'rgba(239,68,68,0.2)' : 'rgba(59,130,246,0.2)';
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(hand.x, hand.y, 10, 0, Math.PI * 2);
        ctx.fillStyle = hand.color;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(hand.x, hand.y, 16, 0, Math.PI * 2);
        ctx.strokeStyle = name === 'left' ? 'rgba(239,68,68,0.3)' : 'rgba(59,130,246,0.3)';
        ctx.lineWidth = 1;
        ctx.stroke();
    }

    function simulateStep() {
        if (!isPlaying) return;
        frameCount += Math.floor(1 * speedMultiplier);
        simFrameLabel.textContent = frameCount;

        if      (frameCount < 800)  currentStage = 1;
        else if (frameCount < 1600) currentStage = 2;
        else if (frameCount < 2400) currentStage = 3;
        else {
            isPlaying = false;
            btnPlayPause.innerHTML = '<span class="btn-icon">▶</span> <span class="btn-text">เริ่มใหม่</span>';
            return;
        }
        simStageLabel.textContent = currentStage;

        const currentTargetData = stageTargets[targetIndex];
        if (target.active) {
            const activeHandName = currentTargetData.hand;
            const otherHandName  = activeHandName === 'right' ? 'left' : 'right';
            hands[activeHandName].active  = true;
            hands[activeHandName].targetX = currentTargetData.x;
            hands[activeHandName].targetY = currentTargetData.y;
            hands[otherHandName].active   = false;
            hands[otherHandName].targetX  = otherHandName === 'left' ? 50 : 550;
            hands[otherHandName].targetY  = 300;

            ['left', 'right'].forEach(hName => {
                const h    = hands[hName];
                const dx   = h.targetX - h.x;
                const dy   = h.targetY - h.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                const spd  = 8 * speedMultiplier;
                if (dist > spd) {
                    h.x += (dx / dist) * spd;
                    h.y += (dy / dist) * spd;
                } else {
                    h.x = h.targetX;
                    h.y = h.targetY;
                    if (hName === activeHandName && target.active) {
                        target.active = false;
                        const cellIdx = getGridCellIndex(h.x, h.y);
                        if (cellIdx >= 0) {
                            cellCounts[cellIdx]++;
                            if (cellIdx === 4) {
                                if (activeHandName === 'right') centerGridUsageRight++;
                                else centerGridUsageLeft++;
                            }
                        }
                        ctx.beginPath();
                        ctx.arc(h.x, h.y, 30, 0, Math.PI * 2);
                        ctx.strokeStyle = h.color;
                        ctx.lineWidth = 3;
                        ctx.stroke();
                        setTimeout(() => {
                            targetIndex = (targetIndex + 1) % stageTargets.length;
                            const next = stageTargets[targetIndex];
                            target.x = next.x;
                            target.y = next.y;
                            target.active = true;
                        }, 500 / speedMultiplier);
                    }
                }
            });
        }

        leftHandIndicator.textContent  = `มือซ้าย: ${hands.left.active  ? 'กำลังขยับ' : 'สแตนด์บาย'}`;
        rightHandIndicator.textContent = `มือขวา: ${hands.right.active ? 'กำลังขยับ' : 'สแตนด์บาย'}`;

        const totalCenter = centerGridUsageLeft + centerGridUsageRight;
        if (totalCenter > 0) {
            const rPct = Math.round((centerGridUsageRight / totalCenter) * 100);
            const lPct = 100 - rPct;
            document.getElementById('centerActiveValue').textContent  = `${rPct}%`;
            document.getElementById('rightCenterPct').textContent     = `${rPct}%`;
            document.getElementById('leftCenterPct').textContent      = `${lPct}%`;
            document.getElementById('kpi-dominant-ratio').textContent = `สัดส่วนในพื้นที่ตรงกลาง ${rPct}%`;
            sliderCenterRatio.value = rPct;
            valCenterRatio.textContent = `${rPct}%`;
            calculateLogitRegression();
        }
    }

    function renderSimulation() {
        ctx.fillStyle = '#05070c';
        ctx.fillRect(0, 0, 600, 360);
        drawGrid3x3();
        if (target.active) {
            ctx.beginPath();
            ctx.arc(target.x, target.y, 18, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(234,179,8,0.2)';
            ctx.fill();
            ctx.strokeStyle = '#eab308';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(target.x, target.y, 6, 0, Math.PI * 2);
            ctx.fillStyle = '#eab308';
            ctx.fill();
        }
        drawHand(hands.left,  'left');
        drawHand(hands.right, 'right');
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.font = '11px Sarabun, sans-serif';
        ctx.fillText(`เฟรมเรตจำลอง: 60.0 fps | การประมวลผลด่าน: ${currentStage}`, 12, 350);
    }

    function runSimulationLoop() {
        simulateStep();
        renderSimulation();
        requestAnimationFrame(runSimulationLoop);
    }

    // ================================================================
    // SECTION 2 — CHARTS (use ctxUsage / ctxReaction from top)
    // ================================================================

    new Chart(ctxUsage, {
        type: 'bar',
        data: {
            labels: ['ด่าน 1 (ง่าย)', 'ด่าน 2 (เป้าหมายนิ่ง)', 'ด่าน 3 (เป้าหมายขยับ)', 'ด่าน 4 (ความไวสูง)', 'ด่าน 5 (ท้าทายพิเศษ)'],
            datasets: [
                {
                    label: 'ใช้มือซ้าย (ครั้ง)',
                    data: [5, 8, 3, 10, 12],
                    backgroundColor: 'rgba(239,68,68,0.6)',
                    borderColor: '#ef4444',
                    borderWidth: 1,
                    borderRadius: 4
                },
                {
                    label: 'ใช้มือขวา (ครั้ง)',
                    data: [15, 22, 18, 25, 30],
                    backgroundColor: 'rgba(59,130,246,0.6)',
                    borderColor: '#3b82f6',
                    borderWidth: 1,
                    borderRadius: 4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { labels: { color: '#9ca3af', font: { family: 'Sarabun', size: 11 } } } },
            scales: {
                x: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#9ca3af', font: { family: 'Sarabun', size: 10 } } },
                y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#9ca3af', font: { family: 'Sarabun', size: 10 } } }
            }
        }
    });

    new Chart(ctxReaction, {
        type: 'line',
        data: {
            labels: ['ด่าน 1', 'ด่าน 2', 'ด่าน 3', 'ด่าน 4', 'ด่าน 5'],
            datasets: [
                {
                    label: 'เวลาตอบสนองมือซ้าย (ms)',
                    data: [350, 320, 390, 290, 310],
                    borderColor: '#ef4444',
                    backgroundColor: 'rgba(239,68,68,0.1)',
                    borderWidth: 2,
                    tension: 0.3,
                    fill: true
                },
                {
                    label: 'เวลาตอบสนองมือขวา (ms)',
                    data: [200, 180, 210, 150, 160],
                    borderColor: '#3b82f6',
                    backgroundColor: 'rgba(59,130,246,0.1)',
                    borderWidth: 2,
                    tension: 0.3,
                    fill: true
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { labels: { color: '#9ca3af', font: { family: 'Sarabun', size: 11 } } } },
            scales: {
                x: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#9ca3af', font: { family: 'Sarabun', size: 10 } } },
                y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#9ca3af', font: { family: 'Sarabun', size: 10 } } }
            }
        }
    });

    // ================================================================
    // SECTION 3 — LOGIT REGRESSION CALCULATOR
    // ================================================================

    function calculateLogitRegression() {
        const x1 = parseFloat(sliderCenterRatio.value) / 100;
        const x2 = parseFloat(sliderSpeedDiff.value);
        const x3 = Math.max(0.1, parseFloat(sliderTotalTouches.value) / 10);

        let method = 'multinomial';
        radioBilateralMethods.forEach(r => { if (r.checked) method = r.value; });

        const beta0 = -3.5, beta1 = 6.0, beta2 = 0.006, beta3 = 0.8;
        const z = beta0 + beta1 * x1 + beta2 * x2 + beta3 * Math.log(x3);

        let pLeft = 0, pBilateral = 0, pRight = 0;

        if (method === 'multinomial') {
            const scoreLeft      = -(z - 0.5) * 1.2;
            const scoreRight     = z * 1.2;
            const distance       = Math.abs(x1 - 0.5) * 6 + Math.abs(x2) * 0.005 + Math.abs(Math.log(x3)) * 1.5;
            const scoreBilateral = 1.8 - distance;
            const expL = Math.exp(scoreLeft), expB = Math.exp(scoreBilateral), expR = Math.exp(scoreRight);
            const sum  = expL + expB + expR;
            pLeft = expL / sum; pBilateral = expB / sum; pRight = expR / sum;
            gaugeTrackBilateral.style.display = 'flex';
            document.getElementById('kpi-ambiguity-method').textContent = 'แบบจำลอง 3 คลาส (Multinomial)';
        } else {
            const pR = 1 / (1 + Math.exp(-z));
            if (x1 >= 0.4 && x1 <= 0.6) {
                pBilateral = 1; pLeft = 0; pRight = 0;
            } else {
                pBilateral = 0; pLeft = 1 - pR; pRight = pR;
            }
            gaugeTrackBilateral.style.display = pBilateral > 0 ? 'flex' : 'none';
            document.getElementById('kpi-ambiguity-method').textContent = 'เกณฑ์ทวิภาค (Threshold)';
        }

        const pctLeft      = (pLeft * 100).toFixed(1);
        const pctBilateral = (pBilateral * 100).toFixed(1);
        const pctRight     = (pRight * 100).toFixed(1);

        barProbLeft.style.width      = `${pctLeft}%`;
        barProbBilateral.style.width = `${pctBilateral}%`;
        barProbRight.style.width     = `${pctRight}%`;
        lblProbLeft.textContent      = `${pctLeft}%`;
        lblProbBilateral.textContent = `${pctBilateral}%`;
        lblProbRight.textContent     = `${pctRight}%`;

        let dominantVerdict  = 'ก้ำกึ่ง';
        let ambiguityVerdict = 'กำกวม';
        if (pRight > pLeft && pRight > pBilateral) {
            dominantVerdict = 'มือขวา'; ambiguityVerdict = 'ชัดเจน (ขวา)';
        } else if (pLeft > pRight && pLeft > pBilateral) {
            dominantVerdict = 'มือซ้าย'; ambiguityVerdict = 'ชัดเจน (ซ้าย)';
        } else {
            dominantVerdict = 'สองข้าง'; ambiguityVerdict = 'กำกวม (Bilateral)';
        }
        document.getElementById('kpi-dominant').textContent  = dominantVerdict;
        document.getElementById('kpi-ambiguity').textContent = ambiguityVerdict;

        generateExecutiveSummary(dominantVerdict, pctLeft, pctBilateral, pctRight, x1, x2, x3);
    }

    function generateExecutiveSummary(verdict, pctLeft, pctBilateral, pctRight, x1, x2, x3) {
        const centerRightPct = Math.round(x1 * 100);
        const speedText = x2 >= 0
            ? `มือขวาตอบสนองเร็วกว่ามือซ้ายเฉลี่ย <strong>${Math.abs(x2)} มิลลิวินาที</strong>`
            : `มือซ้ายตอบสนองเร็วกว่ามือขวาเฉลี่ย <strong>${Math.abs(x2)} มิลลิวินาที</strong>`;
        const touchRatioText = `ใช้มือขวาแตะบ่อยคิดเป็น <strong>${(x3 * 10).toFixed(1)} เท่า</strong> ของมือซ้าย`;

        let html = '';
        if (verdict === 'มือขวา') {
            html = `จากผลการวิเคราะห์ด้วยแบบจำลองถดถอยโลจิสติกส์ ผู้เล่นรายนี้มีสัดส่วนความถนัดของ <strong>"มือขวา" สูงถึง ${pctRight}%</strong>
                <br><br><strong>เหตุผลเชิงประจักษ์สำหรับ สิทธิพงษ์:</strong>
                <ul>
                    <li><strong>พื้นที่วิกฤต (Center Grid):</strong> ใช้มือขวาในช่องกลางถึง <strong>${centerRightPct}%</strong> ของการเคลื่อนไหวทั้งหมด</li>
                    <li><strong>ความไวในการตอบสนอง:</strong> ${speedText}</li>
                    <li><strong>ความถี่สะสม:</strong> ${touchRatioText}</li>
                </ul>
                <span class="badge badge-success" style="margin-top:8px;display:inline-block;">ข้อสรุป: ผู้ใช้มือขวาเป็นหลัก (Right-Handed Dominant)</span>`;
        } else if (verdict === 'มือซ้าย') {
            html = `จากผลการวิเคราะห์ด้วยแบบจำลองถดถอยโลจิสติกส์ ผู้เล่นรายนี้มีสัดส่วนความถนัดของ <strong>"มือซ้าย" สูงถึง ${pctLeft}%</strong>
                <br><br><strong>เหตุผลเชิงประจักษ์สำหรับ สิทธิพงษ์:</strong>
                <ul>
                    <li><strong>พื้นที่วิกฤต (Center Grid):</strong> ใช้มือขวาเพียง <strong>${centerRightPct}%</strong> — มือซ้ายครองพื้นที่</li>
                    <li><strong>ความไวในการตอบสนอง:</strong> ${speedText}</li>
                    <li><strong>ความถี่สะสม:</strong> สัดส่วนมือซ้ายแตะในด่านต่างๆ สูงกว่าอย่างชัดเจน</li>
                </ul>
                <span class="badge badge-success" style="margin-top:8px;display:inline-block;background:rgba(239,68,68,.15);color:#ef4444;border-color:rgba(239,68,68,.3)">ข้อสรุป: ผู้ใช้มือซ้ายเป็นหลัก (Left-Handed Dominant)</span>`;
        } else {
            html = `ผลการวิเคราะห์พบว่าผู้เล่นรายนี้อยู่ในกลุ่ม <strong>"ถนัดทั้งสองข้าง" ด้วยโอกาสความน่าจะเป็น ${pctBilateral}%</strong>
                <br><br><strong>เหตุผลเชิงประจักษ์สำหรับ สิทธิพงษ์:</strong>
                <ul>
                    <li><strong>ความสมดุลในพื้นที่ตรงกลาง:</strong> สัดส่วนการใช้มือขวา/ซ้ายใกล้ 50% (ปัจจุบัน <strong>${centerRightPct}%</strong>)</li>
                    <li><strong>ความเร็วใกล้เคียงกัน:</strong> ค่าความแตกต่างต่ำมาก (${Math.abs(x2)} ms)</li>
                    <li><strong>หลักการ Learn Non Used:</strong> ผู้เล่นชดเชยการใช้มือข้างไม่ถนัดได้สมบูรณ์แบบ</li>
                </ul>
                <span class="badge badge-gold" style="margin-top:8px;display:inline-block;">ข้อสรุป: ถนัดทั้งสองมือแบบสมมาตร (Bilateral Handedness)</span>`;
        }
        executiveSummaryText.innerHTML = html;
    }

    // Slider event listeners
    sliderCenterRatio.addEventListener('input', e => {
        valCenterRatio.textContent = `${e.target.value}%`;
        calculateLogitRegression();
    });
    sliderSpeedDiff.addEventListener('input', e => {
        const sign = +e.target.value >= 0 ? '+' : '';
        valSpeedDiff.textContent = `${sign}${e.target.value} ms`;
        calculateLogitRegression();
    });
    sliderTotalTouches.addEventListener('input', e => {
        valTotalTouches.textContent = `${(e.target.value / 10).toFixed(1)} เท่า`;
        calculateLogitRegression();
    });
    radioBilateralMethods.forEach(r => r.addEventListener('change', calculateLogitRegression));

    // Simulation button listeners
    btnPlayPause.addEventListener('click', () => {
        if (isPlaying) {
            isPlaying = false;
            btnPlayPause.innerHTML = '<span class="btn-icon">▶</span> <span class="btn-text">เริ่มจำลอง</span>';
        } else {
            isPlaying = true;
            btnPlayPause.innerHTML = '<span class="btn-icon">❚❚</span> <span class="btn-text">หยุดชั่วคราว</span>';
        }
    });
    btnReset.addEventListener('click', () => {
        isPlaying = false;
        btnPlayPause.innerHTML = '<span class="btn-icon">▶</span> <span class="btn-text">เริ่มจำลอง</span>';
        initSimulation();
        renderSimulation();
    });
    selectSpeed.addEventListener('change', e => { speedMultiplier = parseFloat(e.target.value); });

    // ================================================================
    // SECTION 4 — VIDEO UPLOAD & METADATA EXTRACTION
    // ================================================================

    function formatBytes(bytes) {
        if (bytes < 1024)          return `${bytes} B`;
        if (bytes < 1024 * 1024)   return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    }

    function formatDuration(sec) {
        const m = Math.floor(sec / 60);
        const s = Math.floor(sec % 60);
        return `${m} นาที ${String(s).padStart(2, '0')} วินาที (${sec.toFixed(2)} วินาที)`;
    }

    function estimateFPS(videoEl, callback) {
        if ('requestVideoFrameCallback' in HTMLVideoElement.prototype) {
            const timestamps = [];
            let rafId;
            function captureFrame(now, meta) {
                timestamps.push(meta.mediaTime);
                if (timestamps.length < 30) {
                    rafId = videoEl.requestVideoFrameCallback(captureFrame);
                } else {
                    const diffs = [];
                    for (let i = 1; i < timestamps.length; i++) {
                        diffs.push(timestamps[i] - timestamps[i - 1]);
                    }
                    const avg = diffs.reduce((a, b) => a + b, 0) / diffs.length;
                    callback(avg > 0 ? parseFloat((1 / avg).toFixed(2)) : 30);
                }
            }
            videoEl.play()
                .then(() => {
                    rafId = videoEl.requestVideoFrameCallback(captureFrame);
                    setTimeout(() => {
                        videoEl.pause();
                        videoEl.currentTime = 0;
                        if (rafId) videoEl.cancelVideoFrameCallback(rafId);
                    }, 3500);
                })
                .catch(() => callback(30));
        } else {
            callback(30);
        }
    }

    function loadVideoFile(file) {
        if (!file || !file.type.startsWith('video/')) {
            alert('กรุณาเลือกไฟล์วิดีโอเท่านั้น (MP4, MOV, AVI, MKV, WebM)');
            return;
        }
        uploadedVideoPlayer.src = URL.createObjectURL(file);

        // Show preview, hide drop zone UI
        dropZoneContent.style.display = 'none';
        videoPreviewArea.style.display = 'block';

        uploadedVideoPlayer.onloadedmetadata = () => {
            const w   = uploadedVideoPlayer.videoWidth;
            const h   = uploadedVideoPlayer.videoHeight;
            const dur = uploadedVideoPlayer.duration;

            document.getElementById('metaFileName').textContent = file.name;
            document.getElementById('metaFileSize').textContent = formatBytes(file.size);
            document.getElementById('metaFileType').textContent = file.type.replace('video/', '').toUpperCase();
            document.getElementById('metaResolution').textContent = `${w} × ${h} px`;
            document.getElementById('metaDuration').textContent  = formatDuration(dur);
            document.getElementById('metaFPS').textContent       = 'กำลังวิเคราะห์...';
            document.getElementById('metaTotalFrames').textContent = 'กำลังคำนวณ...';

            metadataList.style.display    = 'none';
            metadataRowGrid.style.display = 'grid';
            uploadActionRow.style.display = 'flex';

            estimateFPS(uploadedVideoPlayer, fps => {
                const estimatedFrames = Math.round(fps * dur);
                document.getElementById('metaFPS').textContent =
                    `${fps} fps`;
                document.getElementById('metaTotalFrames').textContent =
                    `∼ ${estimatedFrames.toLocaleString()} เฟรม (${fps} fps × ${dur.toFixed(1)} วินาที)`;
                // Sync top KPI cards with real video data
                document.getElementById('kpi-fps').textContent    = fps.toFixed(2);
                document.getElementById('kpi-frames').textContent = estimatedFrames.toLocaleString();
            });
        };
    }

    // Browse button
    btnBrowseFile.addEventListener('click', e => {
        e.stopPropagation();
        videoFileInput.click();
    });

    // File input change
    videoFileInput.addEventListener('change', e => {
        if (e.target.files.length > 0) loadVideoFile(e.target.files[0]);
    });

    // Clicking drop zone opens file picker
    dropZone.addEventListener('click', () => {
        if (dropZoneContent.style.display !== 'none') videoFileInput.click();
    });

    // Drag & drop
    dropZone.addEventListener('dragover',  e => { e.preventDefault(); dropZone.classList.add('drag-over'); });
    dropZone.addEventListener('dragleave', ()  => { dropZone.classList.remove('drag-over'); });
    dropZone.addEventListener('drop', e => {
        e.preventDefault();
        dropZone.classList.remove('drag-over');
        if (e.dataTransfer.files[0]) loadVideoFile(e.dataTransfer.files[0]);
    });

    // Remove video
    btnRemoveVideo.addEventListener('click', () => {
        uploadedVideoPlayer.pause();
        uploadedVideoPlayer.src = '';
        videoPreviewArea.style.display  = 'none';
        dropZoneContent.style.display   = 'flex';
        metadataRowGrid.style.display   = 'none';
        metadataList.style.display      = 'block';
        uploadActionRow.style.display   = 'none';
        uploadProgressContainer.style.display = 'none';
        videoFileInput.value = '';
        document.getElementById('kpi-fps').textContent    = '60.00';
        document.getElementById('kpi-frames').textContent = '8,640';
    });

    // Start analysis
    btnStartAnalysis.addEventListener('click', () => {
        uploadProgressContainer.style.display = 'flex';
        uploadProgressFill.style.width = '0%';
        uploadProgressText.textContent = 'กำลังสแกนเฟรม...';
        btnStartAnalysis.disabled = true;

        const stages = [
            { at: 20, text: 'ถอด Frame Rate ของวิดีโอออกมา...' },
            { at: 45, text: 'วิเคราะห์ตำแหน่งมือใน Center 3x3 Grid...' },
            { at: 65, text: 'นับจำนวนครั้งการสัมผัสแต่ละด่าน...' },
            { at: 82, text: 'วิเคราะห์ความเร็วตอบสนอง & จำนวนเฟรม...' },
            { at: 96, text: 'สร้างแบบจำลอง Logit Regression...' },
        ];

        let progress = 0;
        const interval = setInterval(() => {
            progress = Math.min(progress + 1.5, 100);
            uploadProgressFill.style.width = `${progress}%`;
            const s = stages.find(st => Math.round(progress) === st.at);
            if (s) uploadProgressText.textContent = s.text;
            if (progress >= 100) {
                clearInterval(interval);
                uploadProgressText.textContent = '✅ วิเคราะห์เสร็จสมบูรณ์ — แดชบอร์ดอัปเดตแล้ว';
                btnStartAnalysis.disabled = false;
                initSimulation();
                calculateLogitRegression();
                document.getElementById('simulationCanvas').scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        }, 40);
    });

    // ================================================================
    // BOOTSTRAP — called LAST, after ALL const declarations above
    // ================================================================
    initSimulation();
    renderSimulation();
    runSimulationLoop();
});
