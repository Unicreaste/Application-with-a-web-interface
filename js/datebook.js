(function () {

    const datebookList = document.getElementById('datebook-list');

    if (!datebookList) {
        console.error('Datebook: список событий не найден');
        return;
    }

    let datebookManager = null;


    // ==========================================
    // EMPTY STATE
    // ==========================================

    function showEmptyMessage(message) {

        datebookList.innerHTML = '';

        const empty = document.createElement('div');

        empty.className = 'datebook-empty';
        empty.textContent = message;

        datebookList.appendChild(empty);
    }


    // ==========================================
    // DATE FORMATTING
    // ==========================================

    function isSameDay(date1, date2) {

        return date1.getFullYear() === date2.getFullYear() &&
            date1.getMonth() === date2.getMonth() &&
            date1.getDate() === date2.getDate();

    }


    function formatEventDate(event, now) {

        const start = new Date(Number(event.start_at));
        const end = new Date(Number(event.end_at));

        const tomorrow = new Date(
            now.getFullYear(),
            now.getMonth(),
            now.getDate() + 1
        );

        let dayLabel;

        if (isSameDay(start, now)) {

            dayLabel = 'Сегодня';

        } else if (isSameDay(start, tomorrow)) {

            dayLabel = 'Завтра';

        } else {

            dayLabel = start.toLocaleDateString('ru-RU', {
                day: 'numeric',
                month: 'short'
            });

        }

        if (Boolean(event.all_day)) {
            return `${dayLabel} · Весь день`;
        }

        const nowMs = now.getTime();

        if (Number(event.start_at) <= nowMs &&
            Number(event.end_at) > nowMs) {

            return `Сейчас · до ${end.toLocaleTimeString('ru-RU', {
                hour: '2-digit',
                minute: '2-digit'
            })}`;

        }

        const time = start.toLocaleTimeString('ru-RU', {
            hour: '2-digit',
            minute: '2-digit'
        });

        return `${dayLabel} · ${time}`;
    }


    // ==========================================
    // RENDER EVENTS
    // ==========================================

    function renderEvents(events) {

        datebookList.innerHTML = '';

        if (!events || events.length === 0) {

            showEmptyMessage('Нет запланированных событий');

            return;
        }

        events.forEach(event => {

            const eventElement = document.createElement('div');
            eventElement.className = 'datebook-event';

            const marker = document.createElement('div');
            marker.className = 'datebook-event-marker';

            const content = document.createElement('div');
            content.className = 'datebook-event-content';

            const date = document.createElement('div');
            date.className = 'datebook-event-date';
            date.textContent = formatEventDate(event, new Date());

            const title = document.createElement('div');
            title.className = 'datebook-event-title';
            title.textContent = event.title;

            content.appendChild(date);
            content.appendChild(title);

            eventElement.appendChild(marker);
            eventElement.appendChild(content);

            datebookList.appendChild(eventElement);

        });

    }


    // ==========================================
    // LOAD UPCOMING EVENTS
    // ==========================================

    function loadUpcomingEvents() {

        datebookManager.loadUpcomingEvents(
            Date.now(),
            2,
            function (events) {

                renderEvents(events || []);

            }
        );

    }


    // ==========================================
    // LOAD TODAY EVENTS
    // ==========================================

    function loadMiniCalendar() {

        if (!datebookManager) {
            return;
        }

        const now = new Date();
        const nowMs = now.getTime();

        const todayStart = new Date(
            now.getFullYear(),
            now.getMonth(),
            now.getDate()
        ).getTime();

        const tomorrowStart = new Date(
            now.getFullYear(),
            now.getMonth(),
            now.getDate() + 1
        ).getTime();


        datebookManager.loadEvents(
            todayStart,
            tomorrowStart,
            function (todayEvents) {

                const activeToday = (todayEvents || [])
                    .filter(event => Number(event.end_at) > nowMs);

                if (activeToday.length > 0) {

                    renderEvents(activeToday);

                } else {

                    loadUpcomingEvents();

                }

            }
        );

    }


    // ==========================================
    // CONNECT TO QT WEBCHANNEL
    // ==========================================

    if (!window.appChannelReady) {

        console.error('Datebook: WebChannel не найден');

        showEmptyMessage('Календарь недоступен');

        return;
    }

    window.appChannelReady

        .then(channel => {

            datebookManager = channel.objects.datebookManager;

            if (!datebookManager) {

                console.error(
                    'DatebookManager не зарегистрирован в C++'
                );

                showEmptyMessage('Календарь недоступен');

                return;
            }




            console.log('DatebookManager подключён');

            loadMiniCalendar();

            setInterval(loadMiniCalendar, 60000);

            window.datebookRefresh = loadMiniCalendar;

        })

        .catch(error => {

            console.error('Ошибка подключения календаря:', error);

            showEmptyMessage('Не удалось загрузить календарь');

        });
    // ==========================================
    // DATEBOOK WINDOW
    // ==========================================

    const datebookOverlay = document.getElementById('datebook-overlay');
    const datebookWindow = document.getElementById('datebook-window');

    const closeButton = document.getElementById('datebook-close');
    const maximizeButton = document.getElementById('datebook-maximize');


    function openDatebookWindow() {

        if (!datebookOverlay || !datebookWindow) {
            return;
        }

        datebookOverlay.classList.add('is-open');
        datebookOverlay.setAttribute('aria-hidden', 'false');

        loadCalendarMonth();

        if (closeButton) {
            closeButton.focus();
        }

    }


    function closeDatebookWindow() {

        if (!datebookOverlay || !datebookWindow) {
            return;
        }

        datebookOverlay.classList.remove('is-open', 'is-maximized');
        datebookWindow.classList.remove('is-maximized');

        datebookOverlay.setAttribute('aria-hidden', 'true');

    }


    // Открытие по событию от перетаскиваемого мини-виджета
    document.addEventListener(
        'datebook:open',
        openDatebookWindow
    );


    // Закрытие кнопкой
    if (closeButton) {

        closeButton.addEventListener(
            'click',
            closeDatebookWindow
        );

    }


    // Разворачивание на весь экран
    if (maximizeButton) {

        maximizeButton.addEventListener('click', () => {

            const maximized = datebookWindow.classList.toggle('is-maximized');

            datebookOverlay.classList.toggle(
                'is-maximized',
                maximized
            );

            maximizeButton.setAttribute(
                'aria-pressed',
                String(maximized)
            );

        });

    }


    // Закрытие нажатием на затемнённую область
    if (datebookOverlay) {

        datebookOverlay.addEventListener('click', event => {

            if (event.target === datebookOverlay) {
                closeDatebookWindow();
            }

        });

    }


    // Закрытие клавишей Escape
    document.addEventListener('keydown', event => {

        if (event.key !== 'Escape') {
            return;
        }

        // Сначала закрываем форму редактирования
        if (
            datebookEditor &&
            datebookEditor.classList.contains('is-open')
        ) {
            closeDatebookEditor();
            return;
        }

        // Если форма закрыта — закрываем календарь
        if (
            datebookOverlay &&
            datebookOverlay.classList.contains('is-open')
        ) {
            closeDatebookWindow();
        }

    });


    // ==========================================
    // DATEBOOK — MONTH CALENDAR
    // ==========================================

    const calendarGrid = document.getElementById(
        'datebook-calendar-grid'
    );

    const calendarMonthTitle = document.getElementById(
        'datebook-current-month'
    );

    const calendarSelectedDateElement = document.getElementById(
        'datebook-selected-date'
    );

    const calendarDayEvents = document.getElementById(
        'datebook-day-events'
    );

    const previousMonthButton = document.getElementById(
        'datebook-prev-month'
    );

    const nextMonthButton = document.getElementById(
        'datebook-next-month'
    );

    const todayButton = document.getElementById(
        'datebook-today'
    );


    // Текущий отображаемый месяц
    let calendarViewDate = new Date();

    calendarViewDate = new Date(
        calendarViewDate.getFullYear(),
        calendarViewDate.getMonth(),
        1
    );


    // Выбранная дата
    let calendarSelectedDate = new Date();


    // События загруженного диапазона
    let calendarEvents = [];


    // Номер запроса защищает от устаревших ответов
    let calendarRequestNumber = 0;


    // ==========================================
    // DATE HELPERS
    // ==========================================

    function calendarStartOfDay(date) {

        return new Date(
            date.getFullYear(),
            date.getMonth(),
            date.getDate()
        ).getTime();

    }


    function calendarSameDay(date1, date2) {

        return date1.getFullYear() === date2.getFullYear() &&
            date1.getMonth() === date2.getMonth() &&
            date1.getDate() === date2.getDate();

    }


    function calendarGetEventsForDay(date) {

        const dayStart = calendarStartOfDay(date);

        const dayEnd = new Date(
            date.getFullYear(),
            date.getMonth(),
            date.getDate() + 1
        ).getTime();

        return calendarEvents.filter(event => {

            const start = Number(event.start_at);
            const end = Number(event.end_at);

            // Событие пересекается с выбранным днём
            return start < dayEnd && end > dayStart;

        });

    }


    // ==========================================
    // LOAD MONTH EVENTS FROM SQLITE
    // ==========================================

    function loadCalendarMonth() {

        if (!datebookManager || !calendarGrid) {
            return;
        }

        const year = calendarViewDate.getFullYear();
        const month = calendarViewDate.getMonth();

        const firstDay = new Date(year, month, 1);

        // Понедельник — первый день недели
        const weekdayOffset = (firstDay.getDay() + 6) % 7;

        const gridStart = new Date(
            year,
            month,
            1 - weekdayOffset
        );

        // 6 недель по 7 дней
        const gridEnd = new Date(
            gridStart.getFullYear(),
            gridStart.getMonth(),
            gridStart.getDate() + 42
        );

        const requestNumber = ++calendarRequestNumber;

        calendarDayEvents.innerHTML = '';

        const loading = document.createElement('div');
        loading.className = 'datebook-calendar__empty';
        loading.textContent = 'Загрузка событий...';

        calendarDayEvents.appendChild(loading);


        datebookManager.loadEvents(
            gridStart.getTime(),
            gridEnd.getTime(),
            function (events) {

                // Игнорируем устаревшие ответы
                if (requestNumber !== calendarRequestNumber) {
                    return;
                }

                calendarEvents = Array.isArray(events)
                    ? events
                    : [];

                renderCalendarGrid();
                renderSelectedCalendarDay();

            }
        );

    }


    // ==========================================
    // RENDER MONTH GRID
    // ==========================================

    function renderCalendarGrid() {

        if (!calendarGrid) {
            return;
        }

        calendarGrid.innerHTML = '';

        const year = calendarViewDate.getFullYear();
        const month = calendarViewDate.getMonth();

        const monthName = calendarViewDate.toLocaleDateString(
            'ru-RU',
            {
                month: 'long',
                year: 'numeric'
            }
        );

        calendarMonthTitle.textContent =
            monthName.charAt(0).toLocaleUpperCase('ru-RU') +
            monthName.slice(1);


        const today = new Date();

        const weekdayOffset = (
            new Date(year, month, 1).getDay() + 6
        ) % 7;

        const gridStart = new Date(
            year,
            month,
            1 - weekdayOffset
        );


        for (let i = 0; i < 42; i++) {

            const dayDate = new Date(
                gridStart.getFullYear(),
                gridStart.getMonth(),
                gridStart.getDate() + i
            );

            const dayEvents = calendarGetEventsForDay(dayDate);

            const dayButton = document.createElement('button');

            dayButton.type = 'button';
            dayButton.className = 'datebook-day';


            // Число
            const number = document.createElement('span');

            number.className = 'datebook-day__number';
            number.textContent = dayDate.getDate();

            dayButton.appendChild(number);


            // Отметки событий
            if (dayEvents.length > 0) {

                const markers = document.createElement('span');

                markers.className = 'datebook-day__markers';

                const markerCount = Math.min(dayEvents.length, 3);

                for (let j = 0; j < markerCount; j++) {

                    const dot = document.createElement('span');

                    dot.className = 'datebook-day__dot';

                    markers.appendChild(dot);

                }

                dayButton.appendChild(markers);

            }


            // Дни соседних месяцев
            if (dayDate.getMonth() !== month) {
                dayButton.classList.add('datebook-day--outside');
            }


            // Сегодня
            if (calendarSameDay(dayDate, today)) {
                dayButton.classList.add('datebook-day--today');
            }


            // Выбранный день
            if (calendarSameDay(dayDate, calendarSelectedDate)) {
                dayButton.classList.add('datebook-day--selected');
            }


            // Доступность
            dayButton.setAttribute(
                'aria-label',
                `${dayDate.toLocaleDateString('ru-RU')}, событий: ${dayEvents.length}`
            );

            dayButton.setAttribute(
                'aria-pressed',
                String(calendarSameDay(dayDate, calendarSelectedDate))
            );


            // Выбор даты
            dayButton.addEventListener('click', () => {

                calendarSelectedDate = new Date(
                    dayDate.getFullYear(),
                    dayDate.getMonth(),
                    dayDate.getDate()
                );

                if (dayDate.getMonth() !== calendarViewDate.getMonth() ||
                    dayDate.getFullYear() !== calendarViewDate.getFullYear()) {

                    calendarViewDate = new Date(
                        dayDate.getFullYear(),
                        dayDate.getMonth(),
                        1
                    );

                    loadCalendarMonth();

                } else {

                    renderCalendarGrid();
                    renderSelectedCalendarDay();

                }

            });


            calendarGrid.appendChild(dayButton);

        }

    }


    // ==========================================
    // RENDER SELECTED DAY EVENTS
    // ==========================================

    function renderSelectedCalendarDay() {

        if (!calendarDayEvents || !calendarSelectedDateElement) {
            return;
        }

        const selectedDateText =
            calendarSelectedDate.toLocaleDateString(
                'ru-RU',
                {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric'
                }
            );

        calendarSelectedDateElement.textContent =
            selectedDateText.charAt(0).toLocaleUpperCase('ru-RU') +
            selectedDateText.slice(1);


        calendarDayEvents.innerHTML = '';

        const events = calendarGetEventsForDay(calendarSelectedDate);


        if (events.length === 0) {

            const empty = document.createElement('div');

            empty.className = 'datebook-calendar__empty';
            empty.textContent = 'На этот день событий нет';

            calendarDayEvents.appendChild(empty);

            return;
        }


        events.sort((a, b) => {
            return Number(a.start_at) - Number(b.start_at);
        });


        events.forEach(event => {

            const card = document.createElement('article');

            card.className = 'datebook-calendar__event';


            const time = document.createElement('div');

            time.className = 'datebook-calendar__event-time';


            if (Boolean(event.all_day)) {

                time.textContent = 'Весь день';

            } else {

                const start = new Date(Number(event.start_at));
                const end = new Date(Number(event.end_at));

                const timeOptions = {
                    hour: '2-digit',
                    minute: '2-digit'
                };

                const startTime = start.toLocaleTimeString(
                    'ru-RU',
                    timeOptions
                );

                const endTime = end.toLocaleTimeString(
                    'ru-RU',
                    timeOptions
                );

                if (calendarSameDay(start, end)) {

                    time.textContent = `${startTime} — ${endTime}`;

                } else {

                    const startDate = start.toLocaleDateString(
                        'ru-RU',
                        {
                            day: 'numeric',
                            month: 'short'
                        }
                    );

                    const endDate = end.toLocaleDateString(
                        'ru-RU',
                        {
                            day: 'numeric',
                            month: 'short'
                        }
                    );

                    time.textContent =
                        `${startDate} ${startTime} — ${endDate} ${endTime}`;

                }

            }


            const title = document.createElement('div');

            title.className = 'datebook-calendar__event-title';
            title.textContent = event.title || 'Без названия';


            card.appendChild(time);
            card.appendChild(title);



            if (event.description) {

                const description = document.createElement('div');

                description.className =
                    'datebook-calendar__event-description';

                description.textContent = event.description;

                card.appendChild(description);

            }

            // Кнопка редактирования события
            // Кнопка редактирования события
            const editButton = document.createElement('button');

            editButton.type = 'button';
            editButton.className = 'datebook-calendar__event-edit';
            editButton.textContent = 'Редактировать';

            editButton.addEventListener('click', (clickEvent) => {

                clickEvent.stopPropagation();

                openDatebookEditor(event);

            });

            card.appendChild(editButton);

            // Добавляем готовую карточку в панель событий
            calendarDayEvents.appendChild(card);

        });

    }


    // ==========================================
    // MONTH NAVIGATION
    // ==========================================

    if (previousMonthButton) {

        previousMonthButton.addEventListener('click', () => {

            calendarViewDate = new Date(
                calendarViewDate.getFullYear(),
                calendarViewDate.getMonth() - 1,
                1
            );

            calendarSelectedDate = new Date(
                calendarViewDate.getFullYear(),
                calendarViewDate.getMonth(),
                1
            );

            loadCalendarMonth();

        });

    }


    if (nextMonthButton) {

        nextMonthButton.addEventListener('click', () => {

            calendarViewDate = new Date(
                calendarViewDate.getFullYear(),
                calendarViewDate.getMonth() + 1,
                1
            );

            calendarSelectedDate = new Date(
                calendarViewDate.getFullYear(),
                calendarViewDate.getMonth(),
                1
            );

            loadCalendarMonth();

        });

    }


    if (todayButton) {

        todayButton.addEventListener('click', () => {

            const today = new Date();

            calendarViewDate = new Date(
                today.getFullYear(),
                today.getMonth(),
                1
            );

            calendarSelectedDate = today;

            loadCalendarMonth();

        });

    }

    // ==========================================
    // DATEBOOK — EVENT EDITING
    // ==========================================

    const datebookEditor = document.getElementById('datebook-editor');

    const datebookEditorForm = document.getElementById(
        'datebook-editor-form'
    );

    const datebookEditorClose = document.getElementById(
        'datebook-editor-close'
    );

    const datebookEditorCancel = document.getElementById(
        'datebook-editor-cancel'
    );

    const datebookEditorTitle = document.getElementById(
        'datebook-edit-title'
    );

    const datebookEditorDescription = document.getElementById(
        'datebook-edit-description'
    );

    const datebookEditorStart = document.getElementById(
        'datebook-edit-start'
    );

    const datebookEditorEnd = document.getElementById(
        'datebook-edit-end'
    );

    const datebookEditorAllDay = document.getElementById(
        'datebook-edit-all-day'
    );

    const datebookEditorError = document.getElementById(
        'datebook-editor-error'
    );

    const datebookEditorSave = document.getElementById(
        'datebook-editor-save'
    );

    const datebookEditorDelete = document.getElementById(
        'datebook-editor-delete'
    );

    const datebookEditorHeading = document.getElementById(
        'datebook-editor-heading'
    );

    const datebookAddEventButton = document.getElementById(
        'datebook-add-event'
    );


    // Активное редактируемое событие
    let editingDatebookEvent = null;


    // ==========================================
    // FORMAT DATE FOR INPUT
    // ==========================================

    function datebookToLocalInput(timestamp) {

        const date = new Date(Number(timestamp));

        const localDate = new Date(
            date.getTime() - date.getTimezoneOffset() * 60000
        );

        return localDate.toISOString().slice(0, 16);

    }


    // ==========================================
    // OPEN EDITOR
    // ==========================================

    function openDatebookEditor(event) {

        if (!datebookEditor || !event) {
            return;
        }

        editingDatebookEvent = event;

        datebookEditorForm.reset();

        // Заголовок формы
        datebookEditorHeading.textContent = 'Редактирование события';

        // Заполняем существующие данные
        datebookEditorTitle.value = event.title || '';
        datebookEditorDescription.value = event.description || '';

        datebookEditorStart.value =
            datebookToLocalInput(event.start_at);

        datebookEditorEnd.value =
            datebookToLocalInput(event.end_at);

        datebookEditorAllDay.checked =
            Boolean(event.all_day);

        // Удаление доступно только для существующего события
        if (datebookEditorDelete) {
            datebookEditorDelete.hidden = false;
        }

        datebookEditorError.textContent = '';

        datebookEditorSave.disabled = false;
        datebookEditorSave.textContent = 'Сохранить изменения';

        datebookEditor.classList.add('is-open');
        datebookEditor.setAttribute('aria-hidden', 'false');

        datebookEditorTitle.focus();
    }

    // ==========================================
    // OPEN CREATE EVENT FORM
    // ==========================================

    function openDatebookCreateEditor() {

        if (!datebookEditor || !datebookEditorForm) {
            return;
        }

        // Нет выбранного события — значит, создаём новое
        editingDatebookEvent = null;

        datebookEditorForm.reset();

        datebookEditorHeading.textContent = 'Новое событие';

        datebookEditorTitle.value = '';
        datebookEditorDescription.value = '';

        datebookEditorAllDay.checked = false;

        // Удаление при создании не показываем
        if (datebookEditorDelete) {
            datebookEditorDelete.hidden = true;
        }

        datebookEditorError.textContent = '';

        datebookEditorSave.disabled = false;
        datebookEditorSave.textContent = 'Создать событие';


        // Дата берётся из выбранной ячейки календаря
        const selected = new Date(calendarSelectedDate);

        let start = new Date(
            selected.getFullYear(),
            selected.getMonth(),
            selected.getDate(),
            9,
            0,
            0,
            0
        );

        const now = new Date();

        // Если создаём событие на сегодня,
        // предлагаем ближайшее удобное время
        if (
            calendarSameDay(selected, now) &&
            now.getTime() >= start.getTime()
        ) {

            start = new Date(now.getTime() + 15 * 60 * 1000);

            const remainder = start.getMinutes() % 15;

            if (remainder !== 0) {
                start.setMinutes(
                    start.getMinutes() + 15 - remainder
                );
            }

            start.setSeconds(0, 0);
        }


        // По умолчанию продолжительность — один час
        const end = new Date(
            start.getTime() + 60 * 60 * 1000
        );


        datebookEditorStart.value =
            datebookToLocalInput(start.getTime());

        datebookEditorEnd.value =
            datebookToLocalInput(end.getTime());


        datebookEditor.classList.add('is-open');
        datebookEditor.setAttribute('aria-hidden', 'false');

        datebookEditorTitle.focus();
    }

    // Кнопка добавления события
    if (datebookAddEventButton) {

        datebookAddEventButton.addEventListener(
            'click',
            openDatebookCreateEditor
        );

    }


    // ==========================================
    // CLOSE EDITOR
    // ==========================================

    function closeDatebookEditor() {

        if (!datebookEditor) {
            return;
        }

        datebookEditor.classList.remove('is-open');

        datebookEditor.setAttribute('aria-hidden', 'true');

        editingDatebookEvent = null;

        datebookEditorForm.reset();

        datebookEditorError.textContent = '';

        datebookEditorSave.disabled = false;

    }


    if (datebookEditorClose) {

        datebookEditorClose.addEventListener(
            'click',
            closeDatebookEditor
        );

    }


    if (datebookEditorCancel) {

        datebookEditorCancel.addEventListener(
            'click',
            closeDatebookEditor
        );

    }

    // ==========================================
    // DELETE EVENT
    // ==========================================

    if (datebookEditorDelete) {

        datebookEditorDelete.addEventListener('click', () => {

            if (!datebookManager || !editingDatebookEvent) {
                return;
            }

            const eventId = Number(editingDatebookEvent.id);

            const eventTitle =
                editingDatebookEvent.title || 'Без названия';


            // Подтверждение удаления
            const confirmed = window.confirm(
                `Удалить событие «${eventTitle}»?\n\nЭто действие нельзя отменить.`
            );

            if (!confirmed) {
                return;
            }


            datebookEditorDelete.disabled = true;
            datebookEditorDelete.textContent = 'Удаление...';


            datebookManager.deleteEvent(
                eventId,
                function (success) {

                    datebookEditorDelete.disabled = false;
                    datebookEditorDelete.textContent = 'Удалить событие';


                    if (!success) {

                        datebookEditorError.textContent =
                            'Не удалось удалить событие';

                        console.error(
                            'Datebook: ошибка удаления события',
                            eventId
                        );

                        return;
                    }


                    console.log(
                        'Событие удалено:',
                        eventId
                    );


                    // Закрываем форму
                    closeDatebookEditor();


                    // Перезагружаем календарь
                    loadCalendarMonth();


                    // Обновляем мини-виджет
                    if (typeof window.datebookRefresh === 'function') {
                        window.datebookRefresh();
                    }

                }
            );

        });

    }


    // Закрытие по нажатию на затемнённую область
    if (datebookEditor) {

        datebookEditor.addEventListener('click', event => {

            if (event.target === datebookEditor) {
                closeDatebookEditor();
            }

        });

    }


    // ==========================================
    // SAVE CHANGES TO SQLITE
    // ==========================================

    // ==========================================
    // SAVE OR CREATE EVENT
    // ==========================================

    if (datebookEditorForm) {

        datebookEditorForm.addEventListener('submit', event => {

            event.preventDefault();

            if (!datebookManager) {

                datebookEditorError.textContent =
                    'База данных недоступна';

                return;
            }


            const title = datebookEditorTitle.value.trim();

            const description =
                datebookEditorDescription.value.trim();

            const allDay = datebookEditorAllDay.checked;


            // Проверяем даты
            if (
                !datebookEditorStart.value ||
                !datebookEditorEnd.value
            ) {

                datebookEditorError.textContent =
                    'Укажите дату начала и окончания';

                return;
            }


            const startDate = new Date(datebookEditorStart.value);
            const endDate = new Date(datebookEditorEnd.value);

            let startMs = startDate.getTime();
            let endMs = endDate.getTime();


            if (
                !title ||
                !Number.isFinite(startMs) ||
                !Number.isFinite(endMs)
            ) {

                datebookEditorError.textContent =
                    'Проверьте заполнение полей';

                return;
            }


            // Для события на весь день используем
            // начало суток и начало следующих суток.
            // Время суток при этом не влияет на продолжительность.

            if (allDay) {

                startMs = new Date(
                    startDate.getFullYear(),
                    startDate.getMonth(),
                    startDate.getDate()
                ).getTime();

                endMs = new Date(
                    endDate.getFullYear(),
                    endDate.getMonth(),
                    endDate.getDate()
                ).getTime();

                // Если выбрана одна дата,
                // событие длится весь этот день.
                if (endMs <= startMs) {

                    endMs = new Date(
                        startDate.getFullYear(),
                        startDate.getMonth(),
                        startDate.getDate() + 1
                    ).getTime();

                }

            }


            if (endMs <= startMs) {

                datebookEditorError.textContent =
                    'Окончание события должно быть позже начала';

                return;
            }


            const isEditing = Boolean(editingDatebookEvent);

            const eventId = isEditing
                ? Number(editingDatebookEvent.id)
                : null;


            datebookEditorSave.disabled = true;

            datebookEditorSave.textContent = isEditing
                ? 'Сохранение...'
                : 'Создание...';


            // ==========================================
            // SUCCESS
            // ==========================================

            function finishSaving(savedId) {

                console.log(
                    'Событие сохранено:',
                    savedId
                );


                // Переходим к дате сохранённого события
                const savedDate = new Date(startMs);

                calendarSelectedDate = new Date(
                    savedDate.getFullYear(),
                    savedDate.getMonth(),
                    savedDate.getDate()
                );

                calendarViewDate = new Date(
                    savedDate.getFullYear(),
                    savedDate.getMonth(),
                    1
                );


                closeDatebookEditor();

                // Обновляем календарь
                loadCalendarMonth();

                // Обновляем мини-виджет
                if (typeof window.datebookRefresh === 'function') {
                    window.datebookRefresh();
                }

            }


            // ==========================================
            // ERROR
            // ==========================================

            function saveFailed(message) {

                datebookEditorSave.disabled = false;

                datebookEditorSave.textContent = isEditing
                    ? 'Сохранить изменения'
                    : 'Создать событие';

                datebookEditorError.textContent = message;

            }


            // ==========================================
            // UPDATE EXISTING EVENT
            // ==========================================

            if (isEditing) {

                datebookManager.updateEvent(
                    eventId,
                    title,
                    description,
                    startMs,
                    endMs,
                    allDay,
                    function (success) {

                        if (!success) {

                            saveFailed(
                                'Не удалось сохранить изменения'
                            );

                            console.error(
                                'Ошибка обновления события:',
                                eventId
                            );

                            return;
                        }

                        finishSaving(eventId);

                    }
                );

            } else {

                // ==========================================
                // CREATE NEW EVENT
                // ==========================================

                datebookManager.addEvent(
                    title,
                    description,
                    startMs,
                    endMs,
                    allDay,
                    function (createdId) {

                        const id = Number(createdId);

                        if (!Number.isFinite(id) || id <= 0) {

                            saveFailed(
                                'Не удалось создать событие'
                            );

                            console.error(
                                'Ошибка создания события'
                            );

                            return;
                        }

                        finishSaving(id);

                    }
                );

            }

        });

    }

})();