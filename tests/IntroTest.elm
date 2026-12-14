module IntroTest exposing (suite)

import Greeting
import Html.Attributes as Attr
import Test exposing (Test, describe, test)
import Test.Html.Query as Query
import Test.Html.Selector as Sel
import Welcome


suite : Test
suite =
    describe "welcome and greeting"
        [ test "welcome keeps the quiet words" <|
            \_ ->
                Welcome.view ()
                    |> Query.fromHtml
                    |> Query.has
                        [ Sel.class "welcome"
                        , Sel.text "Welcome"
                        , Sel.text "Pansies, that's for thoughts. Note the morning, note the evening, and see what today resembles."
                        , Sel.text "Your notes stay in this browser. Nothing is sent away."
                        , Sel.text "Begin today's check-in"
                        , Sel.text "Ophelia's story"
                        , Sel.text "Ophelia is a trans femme. She checks in with her mental weather each day, a morning note and an evening note, and she wanted that place to stay gentle."
                        , Sel.text "In Pansies, a letter can be for a future you, or for someone you love. You send a loved one's letter yourself, as a link or a file. It stays sealed until the day you chose, and the words travel inside the link, not through any server. It does not go out once a day. That older pace is the feeling."
                        , Sel.text "Ophelia's Flowers, and Pansies with them, are an art project by Ophelia, and partly privacy-preserving software. It tries to protect your privacy as well as it can. She shares it because she cares. She does not want to know your data."
                        , Sel.text "A letter is the one time the page reaches out. Sealing and opening ask the public drand network (https://api.drand.sh) for a time beacon. A letter to future you stays on this device; a letter to someone you love travels only inside the link you send. Neither can be read before the day you chose. A loved one's name, and the day it opens, can be seen in the link before then. The words cannot. If drand cannot be reached, the letter waits. GitHub Pages can host the page. It serves the app, not your notes."
                        , Sel.text "Elm is beautiful, and it cares about beauty and kindness. Thank you, Evan Czaplicki (https://elm-lang.org)."
                        ]
        , test "the story sits under the begin button" <|
            \_ ->
                Welcome.view ()
                    |> Query.fromHtml
                    |> Query.children []
                    |> Query.index 5
                    |> Query.has [ Sel.class "actions" ]
        , test "the story is a quiet disclosure" <|
            \_ ->
                Welcome.view ()
                    |> Query.fromHtml
                    |> Query.children []
                    |> Query.index 6
                    |> Query.has [ Sel.class "welcome-story", Sel.tag "details" ]
        , test "the welcome mark is the painted pansy" <|
            \_ ->
                Welcome.view ()
                    |> Query.fromHtml
                    |> Query.find [ Sel.tag "img", Sel.class "pansy-logo" ]
                    |> Query.has [ Sel.attribute (Attr.src "./pansy-logo.png") ]
        , test "the begin button uses the shared primary button" <|
            \_ ->
                Welcome.view ()
                    |> Query.fromHtml
                    |> Query.find [ Sel.class "btn-primary" ]
                    |> Query.has [ Sel.text "Begin today's check-in" ]
        , test "the greeting shows the words the bridge sent" <|
            \_ ->
                Greeting.view
                    { today = "Tuesday, June 16"
                    , greeting = "Good evening"
                    , lede = "Pansies, that's for thoughts. Today's animal follows your check-in."
                    }
                    |> Query.fromHtml
                    |> Query.find [ Sel.class "greeting" ]
                    |> Query.has [ Sel.text "Good evening" ]
        , test "the day line keeps its class" <|
            \_ ->
                Greeting.view
                    { today = "Tuesday, June 16"
                    , greeting = "Good evening"
                    , lede = "A quiet line."
                    }
                    |> Query.fromHtml
                    |> Query.find [ Sel.class "today" ]
                    |> Query.has [ Sel.text "Tuesday, June 16" ]
        ]
