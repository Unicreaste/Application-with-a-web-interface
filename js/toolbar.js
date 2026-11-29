// ==========================================
// УПРАВЛЕНИЕ БОКОВОЙ ПАНЕЛЬЮ
// ==========================================

const toolbar = document.getElementById('side-toolbar');
const toolbarToggle = document.getElementById('toolbar-toggle');

if (toolbar && toolbarToggle) {

    function setToolbarState(isOpen) {

        toolbar.classList.toggle('is-collapsed', !isOpen);

        toolbarToggle.textContent = isOpen ? '›' : '‹';

        toolbarToggle.setAttribute(
            'aria-expanded',
            String(isOpen)
        );

        toolbarToggle.setAttribute(
            'aria-label',
            isOpen ? 'Закрыть панель' : 'Открыть панель'
        );
    }


    // Открытие и закрытие панели
    toolbarToggle.addEventListener('click', () => {

        const isOpen = !toolbar.classList.contains('is-collapsed');

        setToolbarState(!isOpen);

    });


    // Закрытие при нажатии за пределами панели
    document.addEventListener('mousedown', event => {

        if (!toolbar.contains(event.target)) {
            setToolbarState(false);
        }

    });


    // Закрытие клавишей Escape
    document.addEventListener('keydown', event => {

        if (event.key === 'Escape') {
            setToolbarState(false);
        }

    });

}