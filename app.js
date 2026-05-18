document.addEventListener('DOMContentLoaded', () => {
    // ---- TAB NAVIGATION ----
    const tabBtns = document.querySelectorAll('.tab-btn');
    const sections = document.querySelectorAll('.tool-section');

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            tabBtns.forEach(b => b.classList.remove('active'));
            sections.forEach(s => s.classList.remove('active'));

            btn.classList.add('active');
            document.getElementById(btn.dataset.target).classList.add('active');
        });
    });

    // ---- INTERNAL TOOL (CARDS) ----
    const internalState = {
        cards: [], // { type, title, time, price, size, id }
        currentSize: 'a6' // Ensure consistent sizing per sheet for MVP
    };

    const cardCategorySelect = document.getElementById('card-category');
    const cardSubcategorySelect = document.getElementById('card-subcategory');
    const cardImageInput = document.getElementById('card-image');

    const eventFields = document.getElementById('event-fields');
    const addCardBtn = document.getElementById('add-card-btn');
    const cardQueue = document.getElementById('card-queue');
    const clearCardsBtn = document.getElementById('clear-cards-btn');
    const internalPaperContainer = document.getElementById('internal-paper-container');

    const subcategoriesMap = {
        shopkeeping: ['Cleaning', 'Closing', 'Opening checklists'],
        operational: ['Discounts', 'Giftcards', 'Returns', 'Ordering books'],
        memberships: ['library', 'bookclub & other clubs', 'BRB and workspace'],
        super: ['Consignment <br> (you want your book at SUPeR?)', 'Volunteering', 'Hosting workshops'],
        contacts: [],
        info: []
    };

    const categoryShapes = {
        event: 'shape-line',
        shopkeeping: 'shape-dot',
        operational: 'shape-square',
        memberships: 'shape-dot',
        super: 'shape-triangle',
        contacts: 'shape-pentagon',
        info: 'shape-star'
    };

    let currentImageData = null;

    cardCategorySelect.addEventListener('change', (e) => {
        const cat = e.target.value;

        if (cat === 'event') {
            eventFields.style.display = 'block';
        } else {
            eventFields.style.display = 'none';
        }

        cardSubcategorySelect.innerHTML = '<option value="none">None</option>';
        if (subcategoriesMap[cat] && subcategoriesMap[cat].length > 0) {
            subcategoriesMap[cat].forEach(sub => {
                const opt = document.createElement('option');
                opt.value = sub;
                opt.textContent = sub;
                cardSubcategorySelect.appendChild(opt);
            });
            // Replace title with the first subcategory by default
            document.getElementById('card-title').value = subcategoriesMap[cat][0];
            cardSubcategorySelect.value = subcategoriesMap[cat][0];
        } else if (cat !== 'none') {
            // Replace title with the category name if no subcategories
            document.getElementById('card-title').value = e.target.options[e.target.selectedIndex].text;
        }
    });

    cardSubcategorySelect.addEventListener('change', (e) => {
        if (e.target.value !== 'none') {
            document.getElementById('card-title').value = e.target.value;
        } else {
            let catSelect = document.getElementById('card-category');
            document.getElementById('card-title').value = catSelect.options[catSelect.selectedIndex].text;
        }
    });

    cardImageInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) {
            const reader = new FileReader();
            reader.onload = (event) => {
                const img = new Image();
                img.onload = () => {
                    let targetWidth = img.width;
                    let targetHeight = img.height;
                    const MAX_SIZE = 2400; // Increased to 2400 to support 300dpi printing
                    if (targetWidth > MAX_SIZE || targetHeight > MAX_SIZE) {
                        if (targetWidth > targetHeight) {
                            targetHeight = Math.floor(targetHeight * (MAX_SIZE / targetWidth));
                            targetWidth = MAX_SIZE;
                        } else {
                            targetWidth = Math.floor(targetWidth * (MAX_SIZE / targetHeight));
                            targetHeight = MAX_SIZE;
                        }
                    }

                    const cvs = document.createElement('canvas');
                    cvs.width = targetWidth;
                    cvs.height = targetHeight;
                    const ctx = cvs.getContext('2d');
                    
                    // Fill with white first in case of transparent PNGs
                    ctx.fillStyle = "white";
                    ctx.fillRect(0, 0, targetWidth, targetHeight);
                    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
                    
                    const imgData = ctx.getImageData(0, 0, cvs.width, cvs.height);
                    const data = imgData.data;
                    
                    for (let i = 0; i < data.length; i += 4) {
                        const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
                        const t = lum / 255;
                        // Dark (lum=0) -> #012BD0, Light (lum=255) -> White
                        data[i]     = 1   + (255 - 1)   * t; // R
                        data[i + 1] = 43  + (255 - 43)  * t; // G
                        data[i + 2] = 208 + (255 - 208) * t; // B
                        data[i + 3] = 255; // Force opaque
                    }
                    ctx.putImageData(imgData, 0, 0);
                    currentImageData = cvs.toDataURL('image/jpeg', 0.9);
                    
                    document.getElementById('clear-image-btn').style.display = 'inline-block';
                };
                img.src = event.target.result;
            };
            reader.readAsDataURL(e.target.files[0]);
        } else {
            currentImageData = null;
            document.getElementById('clear-image-btn').style.display = 'none';
        }
    });

    document.getElementById('clear-image-btn').addEventListener('click', (e) => {
        e.preventDefault();
        cardImageInput.value = '';
        currentImageData = null;
        e.target.style.display = 'none';
    });

    document.getElementById('save-layout-btn').addEventListener('click', () => {
        if (internalState.cards.length === 0) {
            alert('No cards to save!');
            return;
        }
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(internalState.cards));
        const a = document.createElement('a');
        a.href = dataStr;
        a.download = "super_cards_template.json";
        a.click();
    });

    document.getElementById('load-layout-input').addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) {
            const reader = new FileReader();
            reader.onload = (event) => {
                try {
                    const loadedCards = JSON.parse(event.target.result);
                    if (Array.isArray(loadedCards)) {
                        internalState.cards = loadedCards;
                        renderCardQueue();
                        renderInternalLayout();
                    } else {
                        alert('Invalid layout file format.');
                    }
                } catch (err) {
                    alert('Error parsing layout file.');
                }
            };
            reader.readAsText(e.target.files[0]);
        }
        e.target.value = ''; // Reset input
    });

    // Global settings were removed.

    addCardBtn.addEventListener('click', () => {
        const category = cardCategorySelect.value;
        const subcategory = cardSubcategorySelect.value;
        const title = document.getElementById('card-title').value;
        const quantity = parseInt(document.getElementById('card-quantity').value, 10);

        // Hardcoded defaults
        const size = 'a6';
        const imageLayout = 'center-bottom-small';
        const imageFit = 'contain';
        const imageData = currentImageData;

        const time = document.getElementById('card-time').value;
        const price = document.getElementById('card-price').value;
        const info = document.getElementById('card-info') ? document.getElementById('card-info').value : '';

        if (!title && title !== '. . .') {
            alert('Please enter a card title.');
            return;
        }

        // Add requested quantity of cards to state
        for (let i = 0; i < quantity; i++) {
            internalState.cards.push({
                id: Date.now() + Math.random().toString(36).substr(2, 9),
                category, subcategory, title, time, price, info, size, imageData, imageLayout, imageFit
            });
        }

        // Update view
        renderCardQueue();
        renderInternalLayout();
    });

    clearCardsBtn.addEventListener('click', () => {
        internalState.cards = [];
        renderCardQueue();
        renderInternalLayout();
    });

    function renderCardQueue() {
        cardQueue.innerHTML = '';
        internalState.cards.forEach(card => {
            const li = document.createElement('li');
            li.innerHTML = `
                <span><strong>${card.title}</strong> (${card.category}, ${card.size})</span>
                <button class="delete-card" data-id="${card.id}">×</button>
            `;
            cardQueue.appendChild(li);
        });

        // Attach delete events
        document.querySelectorAll('.delete-card').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const id = e.target.dataset.id;
                internalState.cards = internalState.cards.filter(c => c.id !== id);
                renderCardQueue();
                renderInternalLayout();
            });
        });
    }

    function renderInternalLayout() {
        internalPaperContainer.innerHTML = '';

        if (internalState.cards.length === 0) {
            internalPaperContainer.innerHTML = `
                <div class="paper-sheet a4-sheet" id="sheet-preview-1">
                    <div class="sheet-grid empty">Add cards to see layout</div>
                </div>
            `;
            return;
        }

        // Group cards by size. (For simplicity, we'll put them on separate sheets if sizes differ)
        const a6Cards = internalState.cards; // A6 is default now

        let sheetCount = 0;

        function createSheets(cards, size, itemsPerSheet) {
            const chunks = [];
            for (let i = 0; i < cards.length; i += itemsPerSheet) {
                chunks.push(cards.slice(i, i + itemsPerSheet));
            }

            chunks.forEach((chunk) => {
                sheetCount++;
                const sheet = document.createElement('div');
                sheet.className = 'paper-sheet a4-sheet';
                sheet.id = `internal-sheet-${sheetCount}`;

                const grid = document.createElement('div');
                grid.className = `sheet-grid grid-${size}`;

                chunk.forEach(card => {
                    const cardDiv = document.createElement('div');
                    cardDiv.className = 'mini-card';
                    cardDiv.style.containerType = 'size'; // Allow CSS container queries scaling

                    let contentHtml = '';

                    // Add bottom left subcategory text
                    if (card.category && card.category !== 'none') {
                        let catText = card.category;
                        let option = document.querySelector(`#card-category option[value="${card.category}"]`);
                        if (option) catText = option.textContent;

                        let bottomText = catText;
                        if (card.subcategory && card.subcategory !== 'none') {
                            bottomText = card.subcategory;
                        }

                        contentHtml += `<div class="card-bottom-text">${bottomText}</div>`;
                    }

                    contentHtml += `<div class="card-content-title">${card.title}</div>`;

                    if (card.category === 'event') {
                        contentHtml += `
                            <div class="card-content-detail">${card.time}</div>
                            <div class="card-content-detail">${card.price}</div>
                            <div class="card-content-detail">${card.info || ''}</div>
                        `;
                    } else {
                        // All other categories act as notes by default
                        contentHtml += `<div class="card-content-note-space"></div>`;
                    }

                    // Add Shape (All monochrome blue now)
                    if (card.category && card.category !== 'none' && categoryShapes[card.category]) {
                        contentHtml += `<div class="card-shape ${categoryShapes[card.category]}"></div>`;
                    }

                    // Add Image (Hardcoded to center-bottom-small and contain)
                    if (card.imageData) {
                        contentHtml += `<div class="card-image-wrapper layout-center-bottom-small" style="background-image: url('${card.imageData}'); background-size: contain; background-position: center; background-repeat: no-repeat;"></div>`;
                    }

                    cardDiv.innerHTML = contentHtml;
                    grid.appendChild(cardDiv);
                });

                sheet.appendChild(grid);
                internalPaperContainer.appendChild(sheet);
            });
        }

        if (a6Cards.length > 0) createSheets(a6Cards, 'a6', 4);
    }


    // ---- EXTERNAL TOOL (ZINE) ----
    const extState = {
        sideA: 1, // 1, 2, or 4 panels
        sideB: 1
    };

    // Layout configuration mappings
    const zineGrids = {
        1: 'grid-1',
        2: 'grid-2',
        4: 'grid-4'
    };

    document.querySelectorAll('#side-a-selector .grid-opt').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('#side-a-selector .grid-opt').forEach(b => b.classList.remove('active'));
            const target = e.currentTarget;
            target.classList.add('active');
            extState.sideA = parseInt(target.dataset.val, 10);
            renderZineGrid('a');
        });
    });

    document.querySelectorAll('#side-b-selector .grid-opt').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('#side-b-selector .grid-opt').forEach(b => b.classList.remove('active'));
            const target = e.currentTarget;
            target.classList.add('active');
            extState.sideB = parseInt(target.dataset.val, 10);
            renderZineGrid('b');
        });
    });

    function renderZineGrid(side) {
        const panels = side === 'a' ? extState.sideA : extState.sideB;
        const gridClass = zineGrids[panels];
        const gridId = `drop-grid-${side}`;
        const gridEl = document.getElementById(gridId);

        gridEl.className = `drop-grid ${gridClass}`;

        // Preserve existing images if reducing panels, or just clear them for simplicity
        // For Premium feel, let's keep them if they exist in state, but it's easier to just reset the DOM cells.
        gridEl.innerHTML = '';

        for (let i = 0; i < panels; i++) {
            const dropzone = document.createElement('div');
            dropzone.className = 'drop-zone';
            dropzone.dataset.side = side.toUpperCase();
            dropzone.dataset.index = i;
            dropzone.innerHTML = `<span>Drag Image Here</span>`;

            attachDragEvents(dropzone);
            gridEl.appendChild(dropzone);
        }
    }

    document.getElementById('clear-zine-btn').addEventListener('click', () => {
        renderZineGrid('a');
        renderZineGrid('b');
    });

    // File Drag & Drop Logic
    function attachDragEvents(zone) {
        zone.addEventListener('dragover', (e) => {
            e.preventDefault();
            zone.classList.add('drag-over');
        });

        zone.addEventListener('dragleave', (e) => {
            e.preventDefault();
            zone.classList.remove('drag-over');
        });

        zone.addEventListener('drop', (e) => {
            e.preventDefault();
            zone.classList.remove('drag-over');

            if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                const file = e.dataTransfer.files[0];
                if (!file.type.startsWith('image/')) {
                    alert('Please drop an image file.');
                    return;
                }

                const reader = new FileReader();
                reader.onload = (event) => {
                    zone.innerHTML = ''; // Clear text
                    zone.style.backgroundImage = `url('${event.target.result}')`;
                    zone.style.backgroundSize = 'cover';
                    zone.style.backgroundPosition = 'center';
                    zone.style.backgroundRepeat = 'no-repeat';
                    zone.classList.add('has-image');
                };
                reader.readAsDataURL(file);
            }
        });
    }

    // Initialize DRAG
    document.querySelectorAll('.drop-zone').forEach(attachDragEvents);


    // ---- PDF EXPORT LOGIC ----
    const { jsPDF } = window.jspdf;

    document.getElementById('export-internal-btn').addEventListener('click', async () => {
        const sheets = document.querySelectorAll('#internal-paper-container .paper-sheet');
        if (!sheets || sheets.length === 0 || sheets[0].querySelector('.empty')) {
            alert('Add cards first before exporting.');
            return;
        }

        const pdf = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: 'a4'
        });

        btnToLoading('export-internal-btn', true);

        const isHighRes = document.getElementById('export-dpi-toggle') ? document.getElementById('export-dpi-toggle').checked : true;
        const exportScale = isHighRes ? 5 : 2;

        for (let i = 0; i < sheets.length; i++) {
            const canvas = await html2canvas(sheets[i], {
                scale: exportScale,
                windowWidth: 1024 // Forces desktop rendering on mobile devices
            });
            const imgData = canvas.toDataURL('image/jpeg', isHighRes ? 1.0 : 0.95);

            // A4 dimensions: 210 x 297
            if (i > 0) pdf.addPage();
            pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297);
        }

        pdf.save('super_internal_cards.pdf');
        btnToLoading('export-internal-btn', false, 'Export to PDF');
    });

    document.getElementById('export-external-btn').addEventListener('click', async () => {
        const sideA = document.getElementById('zine-side-a');
        const sideB = document.getElementById('zine-side-b');

        const pdf = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: 'a3'
        });

        btnToLoading('export-external-btn', true);

        // Render Side A
        const canvasA = await html2canvas(sideA, {
            scale: 2,
            windowWidth: 1024
        });
        pdf.addImage(canvasA.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, 297, 420); // A3 Dimensions

        pdf.addPage();

        // Render Side B
        const canvasB = await html2canvas(sideB, {
            scale: 2,
            windowWidth: 1024
        });
        pdf.addImage(canvasB.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, 297, 420);

        pdf.save('super_poster_zine.pdf');
        btnToLoading('export-external-btn', false, 'Export to PDF');
    });

    function btnToLoading(id, isLoading, originalText = '') {
        const btn = document.getElementById(id);
        if (isLoading) {
            btn.dataset.text = btn.innerText;
            btn.innerText = 'Creating PDF...';
            btn.disabled = true;
        } else {
            btn.innerText = originalText || btn.dataset.text;
            btn.disabled = false;
        }
    }
});
