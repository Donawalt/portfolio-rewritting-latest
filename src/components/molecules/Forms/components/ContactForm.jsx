import Style from '../style.module.scss';
import Input from '../../../atoms/Input';
import Button from '../../../atoms/Button/index';
import { BUDGET_RANGES, PERSON_TYPES, validateContactPayload } from '@/shared/contact';

import { useEffect, useRef, useState } from 'react';

const TURNSTILE_SITE_KEY = import.meta.env.PUBLIC_TURNSTILE_SITE_KEY;
const FALLBACK_ERROR = "The message cannot be sent, reach out to me through email contact@donaelwalter.com";
const SUCCESS_MESSAGE = "I've received your message and will get back to you soon.";
const DUPLICATE_MESSAGE = "It looks like I've already heard from you — I'll be in touch soon.";

const Message = ({ type = "error", message = FALLBACK_ERROR }) => {
    const prefix = type === "error" ? "Error:" : type === "info" ? "Note:" : "Success:";
    return <div className={Style.message} data-type={type}>
        <p><b>{prefix}</b> {message}</p>
    </div>
}

const personTypeOptions = PERSON_TYPES.map((value) => ({ value, label: value }));
const budgetOptions = BUDGET_RANGES.map((value) => ({ value, label: value }));

const ContactForm = () => {
    const [status, setStatus] = useState("empty"); // empty | sending | done
    const [feedback, setFeedback] = useState(null); // { type, message }

    const form = useRef();
    const widget = useRef(null);
    const renderedAt = useRef(Date.now());
    const turnstileToken = useRef("");

    // Render the Turnstile widget explicitly once the script loads.
    // Only runs in production, where PUBLIC_TURNSTILE_SITE_KEY is set.
    useEffect(() => {
        if (!TURNSTILE_SITE_KEY) return;
        const renderWidget = () => {
            const el = widget.current;
            if (!el || el.dataset.rendered) return;
            el.dataset.rendered = "1";
            window.turnstile.render(el, {
                sitekey: TURNSTILE_SITE_KEY,
                callback: (token) => { turnstileToken.current = token; },
                "expired-callback": () => { turnstileToken.current = ""; },
            });
        };
        if (window.turnstile) {
            renderWidget();
            return;
        }
        const script = document.createElement("script");
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.onload = renderWidget;
        document.head.appendChild(script);
    }, []);

    const clearForm = () => {
        const inputs = form.current.querySelectorAll('input, textarea, select');
        inputs.forEach(element => {
            element.value = '';
            element.dispatchEvent(new Event('change', { bubbles: true }));
        });
    };

    const reset = () => {
        clearForm();
        renderedAt.current = Date.now();
        turnstileToken.current = "";
        if (window.turnstile && widget.current) window.turnstile.reset(widget.current);
        setFeedback(null);
        setStatus("empty");
    };

    const finish = (type, message) => {
        setFeedback({ type, message });
        setStatus("done");
        setTimeout(reset, 2000);
    };

    const fail = (message) => {
        setFeedback({ type: "error", message });
        setStatus("empty");
    };

    const sendContact = async (e) => {
        e.preventDefault();
        if (status !== "empty") return;

        const formData = new FormData(form.current);
        const payload = {
            firstname: String(formData.get('firstname') || '').trim(),
            lastname: String(formData.get('lastname') || '').trim(),
            email: String(formData.get('email') || '').trim(),
            personType: String(formData.get('personType') || ''),
            budget: String(formData.get('budget') || ''),
            message: String(formData.get('message') || '').trim(),
            website: String(formData.get('website') || ''),
            renderedAt: renderedAt.current,
            turnstileToken: turnstileToken.current,
        };

        const validation = validateContactPayload(payload);
        if (!validation.ok) {
            fail(Object.values(validation.errors)[0] || FALLBACK_ERROR);
            return;
        }

        setStatus("sending");
        try {
            const res = await fetch("/api/contact", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
            const data = await res.json().catch(() => ({}));

            if (res.ok) {
                finish("success", data.message || SUCCESS_MESSAGE);
            } else if (res.status === 409) {
                finish("info", data.message || DUPLICATE_MESSAGE);
            } else if (res.status === 429) {
                fail(data.message || "Too many messages sent, please try again later.");
            } else {
                fail(data.message || FALLBACK_ERROR);
            }
        } catch (error) {
            fail(FALLBACK_ERROR);
        }
    };

    return (
        <form name="aboutContact" ref={form} className={Style.root} onSubmit={sendContact} disabled={status !== "empty"}>
            <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                style={{ position: 'absolute', left: '-9999px', width: '1px', height: '1px', opacity: 0, overflow: 'hidden' }}
            />
            <div className={Style.nameRow}>
                <Input type='text' name='firstname' label='First name' required={true} />
                <Input type='text' name='lastname' label='Last name' required={true} />
            </div>
            <Input type='email' name='email' label='Email' required={true} />
            <Input type='select' name='personType' label='You are' required={true} options={personTypeOptions} />
            <Input type='select' name='budget' label='Project budget range' required={true} options={budgetOptions} />
            <Input type='area' name='message' label='Message' required={true} />
            {TURNSTILE_SITE_KEY && <div className={Style.turnstile} ref={widget} />}
            {feedback && <Message type={feedback.type} message={feedback.message} />}
            <Button type="submit" disabled={status !== "empty"}>
                Get in touch
            </Button>
        </form>
    )
}

export default ContactForm;
