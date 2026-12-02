#include "datebook_manager.h"

#include <QDebug>
#include <QByteArray>
#include <QVariantMap>
#include <QDateTime>

#include <sqlite3.h>

// ==========================================
// CONSTRUCTOR
// ==========================================

DatebookManager::DatebookManager(Database &database, QObject *parent) : QObject(parent), m_database(database)
{
    sqlite3 *db = m_database.handle();

    if (!db) {
        qWarning() << "DatebookManager: database unavailable";
        return;
    }

    const char *sql = R"(
        CREATE TABLE IF NOT EXISTS calendar_events (

            id INTEGER PRIMARY KEY AUTOINCREMENT,

            title TEXT NOT NULL,

            description TEXT NOT NULL DEFAULT '',

            start_at INTEGER NOT NULL,

            end_at INTEGER NOT NULL,

            all_day INTEGER NOT NULL DEFAULT 0,

            created_at INTEGER NOT NULL,

            updated_at INTEGER NOT NULL,

            CHECK(end_at > start_at),

            CHECK(all_day IN (0, 1))

        );

        CREATE INDEX IF NOT EXISTS
        idx_calendar_events_start
        ON calendar_events(start_at);

    )";

    char *errorMessage = nullptr;

    const int result = sqlite3_exec(db, sql, nullptr, nullptr, &errorMessage);

    if (result != SQLITE_OK) {

        qWarning() << "Calendar table creation error:" << (errorMessage ? errorMessage : "Unknown error");

        sqlite3_free(errorMessage);

    } else {

        qDebug() << "DatebookManager: calendar database ready";
    }
}

// ==========================================
// EVENT VALIDATION
// ==========================================

bool
DatebookManager::isValidEvent(const QString &title, qint64 startMs, qint64 endMs) const
{
    if (title.trimmed().isEmpty()) {
        return false;
    }

    if (startMs <= 0 || endMs <= startMs) {
        return false;
    }

    return true;
}

// ==========================================
// LOAD EVENTS BY PERIOD
// ==========================================

QVariantList
DatebookManager::loadEvents(qint64 fromMs, qint64 toMs)
{
    QVariantList events;

    sqlite3 *db = m_database.handle();

    if (!db || toMs <= fromMs) {
        return events;
    }

    const char *sql = R"(
        SELECT
            id,
            title,
            description,
            start_at,
            end_at,
            all_day,
            created_at,
            updated_at

        FROM calendar_events

        WHERE start_at < ?
          AND end_at > ?

        ORDER BY start_at ASC, id ASC;
    )";

    sqlite3_stmt *statement = nullptr;

    if (sqlite3_prepare_v2(db, sql, -1, &statement, nullptr) != SQLITE_OK) {

        qWarning() << "loadEvents error:" << sqlite3_errmsg(db);

        return events;
    }

    sqlite3_bind_int64(statement, 1, toMs);
    sqlite3_bind_int64(statement, 2, fromMs);

    int stepResult;

    while ((stepResult = sqlite3_step(statement)) == SQLITE_ROW) {

        QVariantMap item;

        item.insert("id", sqlite3_column_int64(statement, 0));

        item.insert("title", QString::fromUtf8(reinterpret_cast<const char *>(sqlite3_column_text(statement, 1))));

        item.insert("description",
                    QString::fromUtf8(reinterpret_cast<const char *>(sqlite3_column_text(statement, 2))));

        item.insert("start_at", sqlite3_column_int64(statement, 3));

        item.insert("end_at", sqlite3_column_int64(statement, 4));

        item.insert("all_day", sqlite3_column_int(statement, 5) != 0);

        item.insert("created_at", sqlite3_column_int64(statement, 6));

        item.insert("updated_at", sqlite3_column_int64(statement, 7));

        events.append(item);
    }

    if (stepResult != SQLITE_DONE) {
        qWarning() << "Event reading error:" << sqlite3_errmsg(db);
    }

    sqlite3_finalize(statement);

    return events;
}

// ==========================================
// LOAD UPCOMING EVENTS
// ==========================================

QVariantList
DatebookManager::loadUpcomingEvents(qint64 fromMs, int limit)
{
    QVariantList events;

    sqlite3 *db = m_database.handle();

    if (!db || fromMs <= 0 || limit <= 0) {
        return events;
    }

    const char *sql = R"(
        SELECT
            id,
            title,
            description,
            start_at,
            end_at,
            all_day,
            created_at,
            updated_at

        FROM calendar_events

        WHERE end_at > ?

        ORDER BY start_at ASC, id ASC

        LIMIT ?;
    )";

    sqlite3_stmt *statement = nullptr;

    if (sqlite3_prepare_v2(db, sql, -1, &statement, nullptr) != SQLITE_OK) {

        qWarning() << "loadUpcomingEvents error:" << sqlite3_errmsg(db);

        return events;
    }

    sqlite3_bind_int64(statement, 1, fromMs);
    sqlite3_bind_int(statement, 2, limit);

    int stepResult;

    while ((stepResult = sqlite3_step(statement)) == SQLITE_ROW) {

        QVariantMap item;

        item.insert("id", sqlite3_column_int64(statement, 0));

        item.insert("title", QString::fromUtf8(reinterpret_cast<const char *>(sqlite3_column_text(statement, 1))));

        item.insert("description",
                    QString::fromUtf8(reinterpret_cast<const char *>(sqlite3_column_text(statement, 2))));

        item.insert("start_at", sqlite3_column_int64(statement, 3));

        item.insert("end_at", sqlite3_column_int64(statement, 4));

        item.insert("all_day", sqlite3_column_int(statement, 5) != 0);

        item.insert("created_at", sqlite3_column_int64(statement, 6));

        item.insert("updated_at", sqlite3_column_int64(statement, 7));

        events.append(item);
    }

    if (stepResult != SQLITE_DONE) {
        qWarning() << "Upcoming events reading error:" << sqlite3_errmsg(db);
    }

    sqlite3_finalize(statement);

    return events;
}

// ==========================================
// ADD EVENT
// ==========================================

qint64
DatebookManager::addEvent(const QString &title, const QString &description, qint64 startMs, qint64 endMs, bool allDay)
{
    sqlite3 *db = m_database.handle();

    if (!db || !isValidEvent(title, startMs, endMs)) {
        return -1;
    }

    const char *sql = R"(
        INSERT INTO calendar_events (
            title,
            description,
            start_at,
            end_at,
            all_day,
            created_at,
            updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?);
    )";

    sqlite3_stmt *statement = nullptr;

    if (sqlite3_prepare_v2(db, sql, -1, &statement, nullptr) != SQLITE_OK) {

        qWarning() << "addEvent prepare error:" << sqlite3_errmsg(db);

        return -1;
    }

    const QByteArray titleUtf8 = title.trimmed().toUtf8();
    const QByteArray descriptionUtf8 = description.toUtf8();

    const qint64 now = QDateTime::currentMSecsSinceEpoch();

    sqlite3_bind_text(statement, 1, titleUtf8.constData(), titleUtf8.size(), SQLITE_TRANSIENT);

    sqlite3_bind_text(statement, 2, descriptionUtf8.constData(), descriptionUtf8.size(), SQLITE_TRANSIENT);

    sqlite3_bind_int64(statement, 3, startMs);
    sqlite3_bind_int64(statement, 4, endMs);
    sqlite3_bind_int(statement, 5, allDay ? 1 : 0);

    sqlite3_bind_int64(statement, 6, now);
    sqlite3_bind_int64(statement, 7, now);

    const int result = sqlite3_step(statement);

    qint64 eventId = -1;

    if (result == SQLITE_DONE) {

        eventId = sqlite3_last_insert_rowid(db);

        qDebug() << "Calendar event created:" << eventId;

    } else {

        qWarning() << "addEvent error:" << sqlite3_errmsg(db);
    }

    sqlite3_finalize(statement);

    return eventId;
}

// ==========================================
// UPDATE EVENT
// ==========================================

bool
DatebookManager::updateEvent(qint64 id, const QString &title, const QString &description, qint64 startMs, qint64 endMs,
                             bool allDay)
{
    sqlite3 *db = m_database.handle();

    if (!db || id <= 0 || !isValidEvent(title, startMs, endMs)) {
        return false;
    }

    const char *sql = R"(
        UPDATE calendar_events

        SET
            title = ?,
            description = ?,
            start_at = ?,
            end_at = ?,
            all_day = ?,
            updated_at = ?

        WHERE id = ?;
    )";

    sqlite3_stmt *statement = nullptr;

    if (sqlite3_prepare_v2(db, sql, -1, &statement, nullptr) != SQLITE_OK) {

        qWarning() << "updateEvent prepare error:" << sqlite3_errmsg(db);

        return false;
    }

    const QByteArray titleUtf8 = title.trimmed().toUtf8();
    const QByteArray descriptionUtf8 = description.toUtf8();

    const qint64 now = QDateTime::currentMSecsSinceEpoch();

    sqlite3_bind_text(statement, 1, titleUtf8.constData(), titleUtf8.size(), SQLITE_TRANSIENT);

    sqlite3_bind_text(statement, 2, descriptionUtf8.constData(), descriptionUtf8.size(), SQLITE_TRANSIENT);

    sqlite3_bind_int64(statement, 3, startMs);
    sqlite3_bind_int64(statement, 4, endMs);
    sqlite3_bind_int(statement, 5, allDay ? 1 : 0);
    sqlite3_bind_int64(statement, 6, now);
    sqlite3_bind_int64(statement, 7, id);

    const int result = sqlite3_step(statement);

    const bool success = result == SQLITE_DONE && sqlite3_changes(db) > 0;

    if (!success) {
        qWarning() << "updateEvent error:" << sqlite3_errmsg(db);
    }

    sqlite3_finalize(statement);

    return success;
}

// ==========================================
// DELETE EVENT
// ==========================================

bool
DatebookManager::deleteEvent(qint64 id)
{
    sqlite3 *db = m_database.handle();

    if (!db || id <= 0) {
        return false;
    }

    const char *sql = R"(
        DELETE FROM calendar_events
        WHERE id = ?;
    )";

    sqlite3_stmt *statement = nullptr;

    if (sqlite3_prepare_v2(db, sql, -1, &statement, nullptr) != SQLITE_OK) {

        qWarning() << "deleteEvent prepare error:" << sqlite3_errmsg(db);

        return false;
    }

    sqlite3_bind_int64(statement, 1, id);

    const int result = sqlite3_step(statement);

    const bool success = result == SQLITE_DONE && sqlite3_changes(db) > 0;

    sqlite3_finalize(statement);

    return success;
}
