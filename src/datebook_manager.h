#pragma once

#include "database_manager.h"

#include <QObject>
#include <QVariantList>
#include <QString>
#include <QtGlobal>

class DatebookManager : public QObject
{
    Q_OBJECT

  public:
    explicit DatebookManager(Database &database, QObject *parent = nullptr);

    Q_INVOKABLE QVariantList loadEvents(qint64 fromMs, qint64 toMs);

    Q_INVOKABLE QVariantList loadUpcomingEvents(qint64 fromMs, int limit);

    Q_INVOKABLE qint64 addEvent(const QString &title, const QString &description, qint64 startMs, qint64 endMs,
                                bool allDay);

    Q_INVOKABLE bool updateEvent(qint64 id, const QString &title, const QString &description, qint64 startMs,
                                 qint64 endMs, bool allDay);

    Q_INVOKABLE bool deleteEvent(qint64 id);

  private:
    Database &m_database;

    bool isValidEvent(const QString &title, qint64 startMs, qint64 endMs) const;
};
