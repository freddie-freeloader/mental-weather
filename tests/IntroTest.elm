module IntroTest exposing (suite)

import Greeting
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
                        ]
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
