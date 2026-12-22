/// <reference path="../pb_data/types.d.ts" />

onModelCreate((event) => {
    const target = $os.getenv("FLASHUB_LOG_TARGET") ||
        ($os.getenv("NODE_ENV") === "production" ? "stdout" : "database")

    if (target !== "stdout") {
        return event.next()
    }

    const model = event.model
    const write = model.level >= 8 ? console.error : console.log
    write(JSON.stringify({
        id: model.id,
        created: model.created.string(),
        level: model.level,
        message: model.message,
    }))
}, "_logs")
