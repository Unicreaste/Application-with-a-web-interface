
(function () {

    // ==========================================
    // НАСТРОЙКИ
    // ==========================================

    const API_URL = 'https://www.cbr-xml-daily.ru/daily_jsonp.js';

    // Интервал проверки: 1 час
    const UPDATE_INTERVAL = 60 * 60 * 1000;

    const currencyCodes = ['USD', 'EUR', 'CNY'];

    const statusElement = document.querySelector(
        '.currency-boxstatus'
    );

    const updatedElement = document.querySelector(
        '.currency-box__updated'
    );

    let hasLoadedRates = false;
    let isLoading = false;
    let activeScript = null;
    let timeoutId = null;


    // ==========================================
    // СТАТУС ВИДЖЕТА
    // ==========================================

    function setStatus(status) {

        if (!statusElement) return;

        statusElement.textContent = status;

    }


    // ==========================================
    // ФОРМАТИРОВАНИЕ ЧИСЕЛ
    // ==========================================

    function formatPrice(value) {

        return value.toLocaleString('ru-RU', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });

    }


    // ==========================================
    // ОБНОВЛЕНИЕ ОДНОЙ ВАЛЮТЫ
    // ==========================================

    function updateCurrency(code, currency) {

        const item = document.querySelector(
            `[data-currency="${code}"]`
        );

        if (!item) {
            console.error(`Валюта ${code} не найдена`);
            return;
        }

        const priceElement = item.querySelector(
            '.currency-boxprice'
        );

        const changeElement = item.querySelector(
            '.currency-boxchange'
        );

        if (!priceElement || !changeElement) {
            console.error(`Не найдены элементы валюты ${code}`);
            return;
        }

        // CBR у некоторых валют указывает цену за 10 или
        // более единиц, поэтому обязательно учитываем Nominal.

        const nominal = Number(currency.Nominal) || 1;

        const currentPrice =
            Number(currency.Value) / nominal;

        const previousPrice =
            Number(currency.Previous) / nominal;

        if (
            !Number.isFinite(currentPrice) ||
            !Number.isFinite(previousPrice) ||
            currentPrice <= 0
        ) {
            throw new Error(`Некорректный курс ${code}`);
        }


        // Обновляем цену
        priceElement.textContent =
            `${formatPrice(currentPrice)} ₽`;


        // Определяем направление изменения
        const difference = currentPrice - previousPrice;

        changeElement.classList.remove(
            'up',
            'down',
            'neutral'
        );

        if (difference > 0) {

            changeElement.textContent = '↑';

            changeElement.classList.add('up');

        } else if (difference < 0) {

            changeElement.textContent = '↓';

            changeElement.classList.add('down');

        } else {

            changeElement.textContent = '→';

            changeElement.classList.add('neutral');

        }

    }


    // ==========================================
    // ПОЛУЧЕНИЕ КУРСОВ ИЗ API
    // ==========================================

    function handleRates(rates) {

        if (!rates || !rates.Valute) {
            throw new Error('Неверный формат ответа API');
        }

        // Обновляем каждую валюту
        currencyCodes.forEach(code => {

            const currency = rates.Valute[code];

            if (!currency) {
                throw new Error(`API не вернул валюту ${code}`);
            }

            updateCurrency(code, currency);

        });


        // Дата действия официальных курсов
        const rateDate = new Date(rates.Date);

        if (!Number.isNaN(rateDate.getTime())) {

            const formattedDate = rateDate.toLocaleDateString(
                'ru-RU',
                {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric'
                }
            );

            if (updatedElement) {
                updatedElement.textContent =
                    `Курсы ЦБ на ${formattedDate}`;
            }

        } else if (updatedElement) {

            updatedElement.textContent = 'Курсы обновлены';

        }


        hasLoadedRates = true;

        setStatus('● ONLINE');
        statusElement?.classList.remove('offline');

        console.log('Курсы валют успешно обновлены');

    }


    // ==========================================
    // ОШИБКА ПОЛУЧЕНИЯ ДАННЫХ
    // ==========================================

    function handleError(error) {

        console.error('Ошибка обновления валют:', error);

        setStatus('● OFFLINE');
        statusElement?.classList.add('offline');

        if (updatedElement) {
 
            updatedElement.textContent = hasLoadedRates
                ? 'Нет связи. Показаны последние данные'
                : 'Не удалось загрузить курсы';

        }

    }


    // ==========================================
    // ЗАГРУЗКА API
    // ==========================================

    function loadRates() {

        if (isLoading) return;

        isLoading = true;

        setStatus('● UPDATING');

        if (updatedElement) {
            updatedElement.textContent = 'Обновление данных...';
        }

        // Устанавливаем глобальный callback JSONP
        window.CBR_XML_Daily_Ru = function (rates) {

            clearTimeout(timeoutId);

            try {

                handleRates(rates);

            } catch (error) {

                handleError(error);

            } finally {

                isLoading = false;

                if (activeScript) {
                    activeScript.remove();
                    activeScript = null;
                }

            }

        };


        // Создаём запрос к API
        const script = document.createElement('script');

        script.src = `${API_URL}?_=${Date.now()}`;

        script.async = true;

        activeScript = script;


        // Если сервер недоступен
        script.onerror = function () {

            clearTimeout(timeoutId);

            isLoading = false;

            handleError(
                new Error('Не удалось подключиться к серверу валют')
            );

            script.remove();

            activeScript = null;

        };


        // Защита от зависания запроса
        timeoutId = setTimeout(() => {

            if (!isLoading) return;

            isLoading = false;

            handleError(
                new Error('Превышено время ожидания ответа')
            );

            if (activeScript) {
                activeScript.remove();
                activeScript = null;
            }

        }, 15000);


        document.head.appendChild(script);

    }


    // ==========================================
    // ЗАПУСК ВИДЖЕТА
    // ==========================================

    // Первая загрузка
    loadRates();

    // Последующие проверки каждый час
    setInterval(loadRates, UPDATE_INTERVAL);

})();
