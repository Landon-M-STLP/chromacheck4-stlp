const imageUpload = document.getElementById('imageUpload');
const imagePreview = document.getElementById('imagePreview');
const normalPreview = document.getElementById('normalPreview');
const simPreview = document.getElementById('simPreview');
const simCanvas = document.getElementById('simCanvas');
const placeholderText = document.getElementById('placeholderText');
const privacyNotice = document.getElementById('privacyNotice');
const currentFilterLabel = document.getElementById('currentFilterLabel');

let uploadedImage = new Image();
let currentImageData = null;

// Handle Image Upload
imageUpload.addEventListener('change', function () {
    const file = this.files[0];
    if (!file) return;

    const reader = new FileReader();

    reader.onload = function (e) {
        const imageData = e.target.result;
        currentImageData = imageData;

        uploadedImage.onload = function () {
            imagePreview.src = imageData;
            imagePreview.style.display = 'block';
            
            // Hide placeholders/privacy note
            placeholderText.style.display = 'none';
            if (privacyNotice) privacyNotice.style.display = 'none';

            normalPreview.src = imageData;
            normalPreview.style.display = 'block';

            simPreview.src = imageData;
            simPreview.style.display = 'block';

            simCanvas.width = uploadedImage.width;
            simCanvas.height = uploadedImage.height;

            // Re-apply current filter to the new image
            applyFilter('none', document.querySelector('.controls button.active') || document.querySelector('.controls button'));
        };

        uploadedImage.src = imageData;
    };

    reader.readAsDataURL(file);
});

// Toggle the Educational Info Section
function toggleInfo() {
    const infoDiv = document.getElementById('cvdInfo');
    const btn = document.getElementById('infoBtn');
    
    if (infoDiv.style.display === 'block') {
        infoDiv.style.display = 'none';
        btn.innerText = 'What is CVD?';
    } else {
        infoDiv.style.display = 'block';
        btn.innerText = 'Hide Info';
    }
}

// Filter Logic
function applyFilter(type, buttonElement = null) {
    if (!currentImageData) return;

    setActiveButton(buttonElement);

    simPreview.style.display = 'block';
    simCanvas.style.display = 'none';
    simPreview.style.filter = 'none';
    simPreview.style.webkitFilter = 'none';

    if (type === 'protanopia') {
        simPreview.style.filter = 'url(#protanopia-filter)';
        simPreview.style.webkitFilter = 'url(#protanopia-filter)';
        currentFilterLabel.innerText = 'Protanopia (Red-Blind)';
        currentFilterLabel.style.color = '#d9534f';

    } else if (type === 'deuteranopia') {
        simPreview.style.filter = 'url(#deuteranopia-filter)';
        simPreview.style.webkitFilter = 'url(#deuteranopia-filter)';
        currentFilterLabel.innerText = 'Deuteranopia (Green-Blind)';
        currentFilterLabel.style.color = '#5cb85c';

    } else if (type === 'tritanopia') {
        simPreview.style.filter = 'url(#tritanopia-filter)';
        simPreview.style.webkitFilter = 'url(#tritanopia-filter)';
        currentFilterLabel.innerText = 'Tritanopia (Blue-Blind)';
        currentFilterLabel.style.color = '#428bca';

    } else if (type === 'monochromacy') {
        currentFilterLabel.innerText = 'Blue-Cone Monochromacy';
        currentFilterLabel.style.color = '#004080';
        runBCMSimulation();

    } else {
        currentFilterLabel.innerText = 'Normal View';
        currentFilterLabel.style.color = 'navy';
        simPreview.src = currentImageData;
    }
}

function setActiveButton(buttonElement) {
    const buttons = document.querySelectorAll('.controls button');
    buttons.forEach(button => button.classList.remove('active'));

    if (buttonElement) {
        buttonElement.classList.add('active');
    }
}

// UPDATED BCM Simulation: Keeps blues visible, turns others to grey/black
function runBCMSimulation() {
    if (!uploadedImage.src) return;

    const ctx = simCanvas.getContext('2d');
    simCanvas.width = uploadedImage.width;
    simCanvas.height = uploadedImage.height;

    ctx.clearRect(0, 0, simCanvas.width, simCanvas.height);
    ctx.drawImage(uploadedImage, 0, 0);

    const imageData = ctx.getImageData(0, 0, simCanvas.width, simCanvas.height);
    const data = imageData.data;

    for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        // 1. Calculate standard grayscale (Rod vision)
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;

        // 2. Identify "Blue" areas. 
        // We look for pixels where Blue is significantly higher than Red or Green.
        const blueIntensity = Math.max(0, b - Math.max(r, g));
        
        let newR, newG, newB;

        if (blueIntensity > 10) { 
            // If the pixel is clearly blue, preserve some of that blue hue
            newR = luma * 0.7;
            newG = luma * 0.7;
            newB = luma + (blueIntensity * 0.9); 
        } else {
            // Otherwise, show it as a shade of black/grey
            newR = luma;
            newG = luma;
            newB = luma;
        }

        data[i] = clamp(newR);
        data[i + 1] = clamp(newG);
        data[i + 2] = clamp(newB);
    }

    ctx.putImageData(imageData, 0, 0);
    
    // Simulate photophobia (light sensitivity) and low visual acuity
    softBlurCanvas(ctx, simCanvas.width, simCanvas.height);
    addBCMHaze(ctx, simCanvas.width, simCanvas.height);

    simPreview.style.display = 'none';
    simCanvas.style.display = 'block';
}

function clamp(value) {
    return Math.max(0, Math.min(255, Math.round(value)));
}

function softBlurCanvas(ctx, width, height) {
    const tempCanvas = document.createElement('canvas');
    const tempCtx = tempCanvas.getContext('2d');
    tempCanvas.width = width;
    tempCanvas.height = height;
    tempCtx.drawImage(ctx.canvas, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.globalAlpha = 0.15;
    ctx.drawImage(tempCanvas, -1, 0);
    ctx.drawImage(tempCanvas, 1, 0);
    ctx.drawImage(tempCanvas, 0, -1);
    ctx.drawImage(tempCanvas, 0, 1);
    ctx.globalAlpha = 0.25;
    ctx.drawImage(tempCanvas, 0, 0);
    ctx.globalAlpha = 1.0;
}

function addBCMHaze(ctx, width, height) {
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    // Light blue haze represents the sensitivity to bright light
    gradient.addColorStop(0, 'rgba(200, 225, 255, 0.08)');
    gradient.addColorStop(1, 'rgba(220, 240, 255, 0.05)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
}