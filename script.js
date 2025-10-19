// Enhanced Fruit Inventory Scanner with Advanced Multiple File Upload
document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const uploadArea = document.getElementById('uploadArea');
    const fileInput = document.getElementById('images');
    const filePreviewContainer = document.getElementById('filePreviewContainer');
    const filePreviewGrid = document.getElementById('filePreviewGrid');
    const clearFilesBtn = document.getElementById('clearFiles');
    const uploadFilesBtn = document.getElementById('uploadFiles');
    const status = document.getElementById('status');
    const progressContainer = document.getElementById('progressContainer');
    const progressFill = document.getElementById('progressFill');
    const progressText = document.getElementById('progressText');
    const loadingOverlay = document.getElementById('loadingOverlay');
    const inventoryDiv = document.getElementById('inventory');
    const inventoryStats = document.getElementById('inventoryStats');
    const searchInput = document.getElementById('searchInput');
    const sortSelect = document.getElementById('sortSelect');
    const selectAllBtn = document.getElementById('selectAllBtn');
    const bulkDeleteBtn = document.getElementById('bulkDeleteBtn');
    const exportBtn = document.getElementById('exportBtn');
    const clearAllBtn = document.getElementById('clearAllBtn');

    // State Management
    let selectedFiles = [];
    let inventoryData = [];
    let filteredData = [];
    let selectedItems = new Set();

    // Initialize
    init();

    function init() {
        setupEventListeners();
        loadInventory();
    }

    function setupEventListeners() {
        // Upload area events
        uploadArea.addEventListener('click', () => fileInput.click());
        uploadArea.addEventListener('dragover', handleDragOver);
        uploadArea.addEventListener('dragleave', handleDragLeave);
        uploadArea.addEventListener('drop', handleDrop);
        
        // File input events
        fileInput.addEventListener('change', handleFileSelect);
        
        // Button events
        clearFilesBtn.addEventListener('click', clearSelectedFiles);
        uploadFilesBtn.addEventListener('click', uploadSelectedFiles);
        
        // Inventory events
        searchInput.addEventListener('input', handleSearch);
        sortSelect.addEventListener('change', handleSort);
        selectAllBtn.addEventListener('click', toggleSelectAll);
        bulkDeleteBtn.addEventListener('click', bulkDeleteItems);
        exportBtn.addEventListener('click', exportInventory);
        clearAllBtn.addEventListener('click', clearAllInventory);
    }

    // Drag and Drop Handlers
    function handleDragOver(e) {
        e.preventDefault();
        uploadArea.classList.add('dragover');
    }

    function handleDragLeave(e) {
        e.preventDefault();
        uploadArea.classList.remove('dragover');
    }

    function handleDrop(e) {
        e.preventDefault();
        uploadArea.classList.remove('dragover');
        
        const files = Array.from(e.dataTransfer.files).filter(file => 
            file.type.startsWith('image/')
        );
        
        if (files.length > 0) {
            addFiles(files);
        }
    }

    // File Selection Handler
    function handleFileSelect(e) {
        const files = Array.from(e.target.files);
        addFiles(files);
    }

    function addFiles(files) {
        // Validate files
        const validFiles = files.filter(file => {
            if (!file.type.startsWith('image/')) {
                showStatus('Only image files are allowed', 'error');
                return false;
            }
            if (file.size > 10 * 1024 * 1024) {
                showStatus(`File ${file.name} is too large (max 10MB)`, 'error');
                return false;
            }
            return true;
        });

        // Check total file limit
        if (selectedFiles.length + validFiles.length > 10) {
            showStatus('Maximum 10 files allowed', 'error');
            return;
        }

        // Add files to selection
        validFiles.forEach(file => {
            if (!selectedFiles.find(f => f.name === file.name && f.size === file.size)) {
                selectedFiles.push(file);
            }
        });

        updateFilePreview();
        showStatus(`${validFiles.length} file(s) added. Total: ${selectedFiles.length}`, 'success');
    }

    function updateFilePreview() {
        if (selectedFiles.length === 0) {
            filePreviewContainer.style.display = 'none';
            return;
        }

        filePreviewContainer.style.display = 'block';
        filePreviewGrid.innerHTML = '';

        selectedFiles.forEach((file, index) => {
            const previewItem = document.createElement('div');
            previewItem.className = 'file-preview-item fade-in';
            
            const reader = new FileReader();
            reader.onload = (e) => {
                previewItem.innerHTML = `
                    <button class="remove-file" onclick="removeFile(${index})">
                        <i class="fas fa-times"></i>
                    </button>
                    <img src="${e.target.result}" alt="${file.name}">
                    <div class="file-name">${file.name}</div>
                `;
            };
            reader.readAsDataURL(file);
            
            filePreviewGrid.appendChild(previewItem);
        });
    }

    function removeFile(index) {
        selectedFiles.splice(index, 1);
        updateFilePreview();
        showStatus(`File removed. ${selectedFiles.length} files remaining`, 'info');
    }

    function clearSelectedFiles() {
        selectedFiles = [];
        fileInput.value = '';
        updateFilePreview();
        showStatus('All files cleared', 'info');
    }

    // Upload Functions
    async function uploadSelectedFiles() {
        if (selectedFiles.length === 0) {
            showStatus('Please select files to upload', 'error');
            return;
        }

        const formData = new FormData();
        selectedFiles.forEach(file => {
            formData.append('images', file);
        });

        // Show loading state
        loadingOverlay.style.display = 'flex';
        progressContainer.style.display = 'block';
        uploadFilesBtn.disabled = true;
        uploadFilesBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Uploading...';

        try {
            // Simulate progress
            simulateProgress();

            const response = await fetch('/api/upload', {
                method: 'POST',
                body: formData
            });

            const result = await response.json();

            if (result.success) {
                showStatus(`Successfully uploaded and analyzed ${result.uploaded.length} image(s)!`, 'success');
                clearSelectedFiles();
                await loadInventory();
            } else {
                showStatus('Upload failed: ' + (result.error || 'Unknown error'), 'error');
            }
        } catch (error) {
            console.error('Upload error:', error);
            showStatus('Upload failed: Network error. Please try again.', 'error');
        } finally {
            loadingOverlay.style.display = 'none';
            progressContainer.style.display = 'none';
            uploadFilesBtn.disabled = false;
            uploadFilesBtn.innerHTML = '<i class="fas fa-upload"></i> Upload & Analyze';
        }
    }

    function simulateProgress() {
        let progress = 0;
        const interval = setInterval(() => {
            progress += Math.random() * 15;
            if (progress > 90) progress = 90;
            
            progressFill.style.width = progress + '%';
            progressText.textContent = `Uploading... ${Math.round(progress)}%`;
            
            if (progress >= 90) {
                clearInterval(interval);
            }
        }, 200);
    }

    // Inventory Management
    async function loadInventory() {
        try {
            const response = await fetch('/api/inventory');
            const data = await response.json();
            inventoryData = data;
            filteredData = [...inventoryData];
            
            updateInventoryStats();
            renderInventory();
        } catch (error) {
            console.error('Error loading inventory:', error);
            showStatus('Error loading inventory. Please refresh the page.', 'error');
        }
    }

    function updateInventoryStats() {
        const total = inventoryData.length;
        const expiringSoon = inventoryData.filter(item => item.analysis.expiryEstimate.days <= 2).length;
        const fresh = inventoryData.filter(item => item.analysis.expiryEstimate.days > 3).length;
        const fruitTypes = [...new Set(inventoryData.map(item => item.analysis.typeGuess))].length;

        inventoryStats.innerHTML = `
            <div class="stat-card">
                <h3>${total}</h3>
                <p>Total Items</p>
            </div>
            <div class="stat-card">
                <h3>${expiringSoon}</h3>
                <p>Expiring Soon</p>
            </div>
            <div class="stat-card">
                <h3>${fresh}</h3>
                <p>Fresh Items</p>
            </div>
            <div class="stat-card">
                <h3>${fruitTypes}</h3>
                <p>Fruit Types</p>
            </div>
        `;
    }

    function renderInventory() {
        if (filteredData.length === 0) {
            inventoryDiv.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-box-open"></i>
                    <h3>No inventory items found</h3>
                    <p>Upload some fruit images to get started!</p>
                </div>
            `;
            return;
        }

      inventoryDiv.innerHTML = '';
        filteredData.forEach(item => {
            const card = createInventoryCard(item);
            inventoryDiv.appendChild(card);
        });
    }

    function createInventoryCard(item) {
        const card = document.createElement('div');
        card.className = 'inventory-card slide-up';
        card.dataset.id = item.id;
        
        const expiryDays = item.analysis.expiryEstimate.days;
        const expiryClass = expiryDays <= 1 ? 'text-danger' : 
                           expiryDays <= 2 ? 'text-warning' : 'text-success';
        
        card.innerHTML = `
            <div class="card-header">
                <input type="checkbox" class="card-checkbox" data-id="${item.id}">
                <div class="card-actions">
                    <button class="btn btn-small btn-outline" onclick="viewDetails('${item.id}')">
                        <i class="fas fa-eye"></i> View
                    </button>
                    <button class="btn btn-small btn-danger" onclick="deleteItem('${item.id}')">
                        <i class="fas fa-trash"></i> Delete
                    </button>
                </div>
            </div>
            <img src="${item.path}" alt="${item.analysis.typeGuess}" loading="lazy">
            <div class="card-content">
                <div class="fruit-type">
                    <i class="fas fa-apple-alt"></i>
                    ${item.analysis.typeGuess}
                </div>
                <div class="expiry-info">
                    <div class="expiry-days ${expiryClass}">
                        <i class="fas fa-clock"></i>
                        ${expiryDays} day${expiryDays !== 1 ? 's' : ''} remaining
                    </div>
                    <div class="expiry-reason">${item.analysis.expiryEstimate.reason}</div>
                </div>
                <div class="ai-summary">
                    ${item.analysis.aiSummary || 'No AI analysis available'}
                </div>
                <div class="confidence-badge">
                    <i class="fas fa-brain"></i>
                    Confidence: ${item.analysis.confidence || 85}%
                </div>
                <div class="card-footer">
                    <button class="btn btn-small btn-primary" onclick="markSold('${item.id}')">
                        <i class="fas fa-check"></i> Mark Sold
                    </button>
                </div>
            </div>
        `;

        // Add checkbox event listener
        const checkbox = card.querySelector('.card-checkbox');
        checkbox.addEventListener('change', (e) => {
            if (e.target.checked) {
                selectedItems.add(item.id);
                card.classList.add('selected');
            } else {
                selectedItems.delete(item.id);
                card.classList.remove('selected');
            }
            updateBulkActions();
        });

        return card;
    }

    // Search and Filter Functions
    function handleSearch() {
        const query = searchInput.value.toLowerCase();
        filteredData = inventoryData.filter(item => 
            item.analysis.typeGuess.toLowerCase().includes(query) ||
            item.aiSummary.toLowerCase().includes(query)
        );
        renderInventory();
    }

    function handleSort() {
        const sortBy = sortSelect.value;
        
        switch (sortBy) {
            case 'newest':
                filteredData.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
                break;
            case 'oldest':
                filteredData.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
                break;
            case 'expiry':
                filteredData.sort((a, b) => a.analysis.expiryEstimate.days - b.analysis.expiryEstimate.days);
                break;
            case 'type':
                filteredData.sort((a, b) => a.analysis.typeGuess.localeCompare(b.analysis.typeGuess));
                break;
        }
        
        renderInventory();
    }

    // Bulk Operations
    function toggleSelectAll() {
        const allSelected = selectedItems.size === filteredData.length;
        
        if (allSelected) {
            selectedItems.clear();
            selectAllBtn.innerHTML = '<i class="fas fa-check-square"></i> Select All';
        } else {
            filteredData.forEach(item => selectedItems.add(item.id));
            selectAllBtn.innerHTML = '<i class="fas fa-square"></i> Deselect All';
        }
        
        updateBulkActions();
        renderInventory();
    }

    function updateBulkActions() {
        const selectedCount = selectedItems.size;
        bulkDeleteBtn.disabled = selectedCount === 0;
        bulkDeleteBtn.innerHTML = `<i class="fas fa-trash"></i> Delete Selected (${selectedCount})`;
    }

    async function bulkDeleteItems() {
        if (selectedItems.size === 0) return;
        
        if (!confirm(`Are you sure you want to delete ${selectedItems.size} item(s)?`)) {
            return;
        }

        const deletePromises = Array.from(selectedItems).map(id => 
            fetch('/api/mark-sold', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
            })
        );

        try {
            await Promise.all(deletePromises);
            showStatus(`Successfully deleted ${selectedItems.size} item(s)`, 'success');
            selectedItems.clear();
            await loadInventory();
        } catch (error) {
            console.error('Bulk delete error:', error);
            showStatus('Error deleting items. Please try again.', 'error');
        }
    }

    // Individual Item Operations
    async function deleteItem(id) {
        if (!confirm('Are you sure you want to delete this item?')) {
            return;
        }

        try {
            const response = await fetch('/api/mark-sold', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id })
          });

            const result = await response.json();
            if (result.success) {
                showStatus('Item deleted successfully', 'success');
                await loadInventory();
            } else {
                showStatus('Error deleting item: ' + result.error, 'error');
            }
        } catch (error) {
            console.error('Delete error:', error);
            showStatus('Error deleting item. Please try again.', 'error');
        }
    }

    async function markSold(id) {
        try {
            const response = await fetch('/api/mark-sold', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
            });

            const result = await response.json();
            if (result.success) {
                showStatus('Item marked as sold', 'success');
                await loadInventory();
            } else {
                showStatus('Error marking item as sold: ' + result.error, 'error');
            }
        } catch (error) {
            console.error('Mark sold error:', error);
            showStatus('Error marking item as sold. Please try again.', 'error');
        }
    }

    function viewDetails(id) {
        const item = inventoryData.find(i => i.id === id);
        if (!item) return;

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>${item.analysis.typeGuess} - AI Analysis</h3>
                    <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <img src="${item.path}" alt="${item.analysis.typeGuess}" style="width: 100%; max-height: 300px; object-fit: cover; border-radius: 10px; margin-bottom: 20px;">
                    <div class="analysis-details">
                        <h4>OpenAI Vision Analysis</h4>
                        <p><strong>Fruit Type:</strong> ${item.analysis.typeGuess}</p>
                        <p><strong>Expiry Estimate:</strong> ${item.analysis.expiryEstimate.days} days</p>
                        <p><strong>Reason:</strong> ${item.analysis.expiryEstimate.reason}</p>
                        <p><strong>Confidence:</strong> ${item.analysis.confidence || 85}%</p>
                        <p><strong>Analysis Method:</strong> ${item.analysis.analysisMethod || 'OpenAI Vision API'}</p>
                        <p><strong>Original File:</strong> ${item.originalName || item.filename}</p>
                        <p><strong>Uploaded:</strong> ${new Date(item.createdAt).toLocaleString()}</p>
                        <div class="ai-summary-full">
                            <h5>Full AI Analysis:</h5>
                            <p>${item.analysis.aiSummary}</p>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
    }

    // Export Function
    function exportInventory() {
        const csvContent = generateCSV(inventoryData);
        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `fruit-inventory-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
        
        showStatus('Inventory exported successfully', 'success');
    }

    // Clear All Inventory
    async function clearAllInventory() {
        if (inventoryData.length === 0) {
            showStatus('No items to clear', 'info');
            return;
        }
        
        if (!confirm(`Are you sure you want to clear all ${inventoryData.length} items? This action cannot be undone.`)) {
            return;
        }
        
        try {
            const response = await fetch('/api/clear-all', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' }
            });
            
            const result = await response.json();
            if (result.success) {
                showStatus(`Successfully cleared ${result.clearedCount} items`, 'success');
                selectedItems.clear();
                await loadInventory();
            } else {
                showStatus('Error clearing inventory: ' + result.error, 'error');
            }
        } catch (error) {
            console.error('Clear all error:', error);
            showStatus('Error clearing inventory. Please try again.', 'error');
        }
    }

    function generateCSV(data) {
        const headers = ['Fruit Type', 'Expiry Days', 'Reason', 'AI Summary', 'Upload Date'];
        const rows = data.map(item => [
            item.analysis.typeGuess,
            item.analysis.expiryEstimate.days,
            item.analysis.expiryEstimate.reason,
            item.aiSummary.replace(/\n/g, ' '),
            new Date(item.createdAt).toLocaleString()
        ]);
        
        return [headers, ...rows].map(row => 
            row.map(field => `"${field}"`).join(',')
        ).join('\n');
    }

    // Utility Functions
    function showStatus(message, type = 'info') {
        status.textContent = message;
        status.className = `status-message ${type}`;
        status.style.display = 'block';
        
        setTimeout(() => {
            status.style.display = 'none';
        }, 5000);
    }

    // Global functions for inline event handlers
    window.removeFile = removeFile;
    window.deleteItem = deleteItem;
    window.markSold = markSold;
    window.viewDetails = viewDetails;
});