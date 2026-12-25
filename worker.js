
export default {
  async fetch(request, env) {
    if (request.method !== "POST") {
      return new Response("The Third Mind is running.");
    }

    let update;

    try {
      update = await request.json();
    } catch (error) {
      console.error("Invalid Telegram update:", error);
      return new Response("OK");
    }

    const message = update.message;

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

    let answer;

    try {
      if (!env.AI) {
        throw new Error("AI binding is missing");
      }

      const result = await env.AI.run(
        "@cf/meta/llama-3.1-8b-instruct",
        {
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: message.text }
          ],
          max_tokens: 450,
          temperature: 0.7
        }
      );

      answer = result?.response?.trim();

    } catch (error) {
      console.error("AI ERROR:", error);
      answer = "فعلاً در بخش تحلیل دچار مشکل شدم. کمی بعد دوباره امتحان کنید.";
    }

    if (!answer || answer === "[SILENT]") {
      return new Response("OK");
    }

    try {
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

      const telegramResult = await telegramResponse.json();

      if (!telegramResult.ok) {
        console.error("TELEGRAM ERROR:", telegramResult);
      }

    } catch (error) {
      console.error("SEND MESSAGE ERROR:", error);
    }

    return new Response("OK");
  }
};
