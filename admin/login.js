
const loginForm = document.getElementById("login-form");
const loginMessage = document.getElementById("login-message");
const loginButton = document.getElementById("login-button");

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    loginButton.disabled = true;
    loginButton.textContent = "Signing in...";
    loginMessage.textContent = "";

    try {
        const { data, error } = await window.supabaseClient.auth.signInWithPassword({
            email,
            password
        });

        if (error) throw error;

        const { data: admin, error: adminError } = await window.supabaseClient
    .from("admins")
    .select("user_id")
    .eq("user_id", data.user.id)
    .maybeSingle();

        if (adminError) throw adminError;

        if (!admin) {
            await window.supabaseClient.auth.signOut();
            throw new Error("This account is not authorised to access the admin dashboard.");
        }

        window.location.href = "index.html";

    } catch (error) {
        loginMessage.textContent = error.message || "Unable to sign in. Please try again.";
        loginButton.disabled = false;
        loginButton.textContent = "Sign in";
    }
});
