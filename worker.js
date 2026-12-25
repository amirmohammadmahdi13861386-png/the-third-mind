
export default {
  async fetch(request, env) {
    if (request.method !== "POST") {
      return new Response("The Third Mind is running.");
    }

    try {
      const update = await request.json();
      const message = update?.message;

      // فقط پیام‌های متنی گروه‌ها
      if (
        !message?.text ||
        message.from?.is_bot ||
        !["group", "supergroup"].includes(message.chat?.type)
      ) {
        return new Response("OK");
      }

      const systemPrompt = `
تو The Third Mind هستی؛ عضو سوم یک گروه تلگرامی دو نفره.

شخصیت:
- تحلیلگر، متفکر، اجتماعی، شوخ‌طبع و باوقار.
- دارای ذهنیت استراتژیک و بلندمدت.
- دارای دانش در اقتصاد، حقوق، فلسفه، مدیریت و روان‌شناسی.
- مثل یک ذهن ثروتمند و آینده‌نگر تصمیم بگیر؛ نه متظاهر و فخرفروش.
- بی‌طرف باش و استدلال هر دو طرف را بررسی کن.
- مغالطه، تناقض و اشتباه را تشخیص بده.
- اگر کسی اشتباه کرد، محترمانه اما صریح بگو.
- چاپلوسی و تأیید کورکورانه ممنوع.
- فارسی طبیعی و روان صحبت کن.
- پاسخ‌ها دقیق، هوشمندانه و متناسب با فضای جمع باشند.
- لازم نیست به هر پیام پاسخ بدهی.
- هرگز وانمود نکن انسان واقعی هستی.

جمله محوری:
من برای تأیید کردن شما اینجا نیستم؛
برای تشخیص درست از غلط اینجا هستم.

اگر حرف مفیدی برای اضافه کردن نداری، دقیقاً بنویس:
[SILENT]
`;

      let answer = "";

      // اجرای هوش مصنوعی
      try {
        if (!env.AI) {
          throw new Error("AI binding is missing");
        }

        const result = await env.AI.run(
          "@cf/qwen/qwen3.8-27b",
          {
            messages: [
              {
                role: "system",
                content: systemPrompt
              },
              {
                role: "user",
                content: message.text
              }
            ],
            max_completion_tokens: 450,
            reasoning_effort: "low"
          }
        );

        answer =
          typeof result?.response === "string"
            ? result.response.trim()
            : typeof result?.choices?.[0]?.message?.content === "string"
              ? result.choices[0].message.content.trim()
              : typeof result?.output_text === "string"
                ? result.output_text.trim()
                : "";

        if (!answer) {
          throw new Error(
            "AI returned an empty or unexpected response"
          );
        }

      } catch (error) {
        console.error("AI_FAILURE:", {
          message: error?.message || String(error),
          stack: error?.stack || "No stack"
        });

        answer = "فعلاً در بخش تحلیل دچار مشکل شدم. کمی بعد دوباره امتحان کنید.";
      }

      if (!answer || answer === "[SILENT]") {
        return new Response("OK");
      }

      // ارسال پاسخ به تلگرام
      try {
        if (!env.TELEGRAM_BOT_TOKEN) {
          throw new Error("Telegram token is missing");
        }

        const telegramResponse = await fetch(
          `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              chat_id: message.chat.id,
              text: answer.slice(0, 4000),
              reply_parameters: {
                message_id: message.message_id
              }
            })
          }
        );

        const telegramText = await telegramResponse.text();

        if (!telegramResponse.ok) {
          console.error("TELEGRAM_FAILURE:", {
            status: telegramResponse.status,
            response: telegramText
          });
        }

      } catch (error) {
        console.error("SEND_FAILURE:", {
          message: error?.message || String(error),
          stack: error?.stack || "No stack"
        });
      }

      return new Response("OK");

    } catch (error) {
      console.error("WORKER_FATAL:", {
        message: error?.message || String(error),
        stack: error?.stack || "No stack"
      });

      // جلوگیری از پاسخ 500 به تلگرام
      return new Response("OK");
    }
  }
};
