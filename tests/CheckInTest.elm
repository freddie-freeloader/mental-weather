module CheckInTest exposing (suite)

import CheckIn
import Test exposing (Test, describe, test)
import Test.Html.Query as Query
import Test.Html.Selector as Sel


suite : Test
suite =
    describe "check-in"
        [ test "morning keeps its sections and the seal" <|
            \_ ->
                sample
                    |> CheckIn.view
                    |> Query.fromHtml
                    |> Query.has
                        [ Sel.text "Morning Check-In"
                        , Sel.text "Sleep Quality"
                        , Sel.text "Sleep Quality: 0"
                        , Sel.text "Submit Morning Check-In"
                        ]
        , test "a custom question keeps its name" <|
            \_ ->
                { sample | questions = [ { id = "q1", section = "Custom", label = "Rain check", kind = "text", min = 0, max = 0, step = 1, hasMax = False, placeholder = "", value = "" } ] }
                    |> CheckIn.view
                    |> Query.fromHtml
                    |> Query.find [ Sel.id "checkin-q1" ]
                    |> Query.has [ Sel.tag "input" ]
        , test "the medication line uses the saved name" <|
            \_ ->
                sample
                    |> CheckIn.view
                    |> Query.fromHtml
                    |> Query.has [ Sel.text "Promethazine taken (mg, e.g., 25 or 50)" ]
        ]


sample : CheckIn.Model
sample =
    { title = "Morning Check-In"
    , notice = ""
    , noticeTick = 0
    , medicationToken = "{medicationName}"
    , medicationFallback = "Promethazine"
    , questions =
        [ { id = "sleepQuality", section = "Sleep Quality", label = "Sleep Quality", kind = "slider", min = -5, max = 5, step = 1, hasMax = True, placeholder = "", value = "0" }
        , { id = "medicationName", section = "Medication & Physical", label = "Medication name", kind = "text", min = 0, max = 0, step = 1, hasMax = False, placeholder = "", value = "Promethazine" }
        , { id = "promethazineTaken", section = "Medication & Physical", label = "{medicationName} taken (mg, e.g., 25 or 50)", kind = "number", min = 0, max = 0, step = 1, hasMax = False, placeholder = "", value = "0" }
        ]
    , busy = False
    , card = Nothing
    }
